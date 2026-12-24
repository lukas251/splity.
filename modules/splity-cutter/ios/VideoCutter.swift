import AVFoundation
import ExpoModulesCore
import UIKit

enum CutterError {
  case unreadable
  case cancelled
  case interrupted
  case noSpace
  case photosDenied

  var exception: Exception {
    switch self {
    case .unreadable:
      return Exception(name: "UnreadableVideo", description: "The video cannot be read or split", code: "ERR_UNREADABLE")
    case .cancelled:
      return Exception(name: "SplitCancelled", description: "The split was cancelled", code: "ERR_CANCELLED")
    case .interrupted:
      return Exception(name: "SplitInterrupted", description: "iOS interrupted the split", code: "ERR_INTERRUPTED")
    case .noSpace:
      return Exception(name: "NoSpace", description: "Not enough free space", code: "ERR_NO_SPACE")
    case .photosDenied:
      return Exception(name: "PhotosDenied", description: "Adding to Photos is not allowed", code: "ERR_PHOTOS_DENIED")
    }
  }
}

struct VideoInfo: Record {
  @Field var duration: Double = 0
  @Field var size: Double = 0
  @Field var thumb: String?
}

struct ClipInfo: Record {
  @Field var file: String = ""
  @Field var thumb: String?
  @Field var duration: Double = 0
}

/// Lets a split finish if the user briefly leaves the app. iOS requires it to be ended on expiry.
@MainActor
final class BackgroundTime {
  private var id = UIBackgroundTaskIdentifier.invalid

  init() {
    id = UIApplication.shared.beginBackgroundTask(withName: "Splity") { [weak self] in
      MainActor.assumeIsolated { self?.end() }
    }
  }

  func end() {
    guard id != .invalid else { return }
    UIApplication.shared.endBackgroundTask(id)
    id = .invalid
  }
}

/// Splits a video by copying its compressed samples. Nothing is decoded or re-encoded.
final class VideoCutter: @unchecked Sendable {
  private let lock = NSLock()
  private var isCancelled = false
  private var session: AVAssetExportSession?
  private var cached: (url: URL, asset: AVURLAsset, track: AVAssetTrack, timescale: CMTimeScale)?

  static let clipsFolder: URL = {
    let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    var folder = support.appendingPathComponent("Splits", isDirectory: true)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    // Clips can weigh several GB: keep them out of the iCloud backup.
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? folder.setResourceValues(values)
    return folder
  }()

  static func deleteSplit(_ id: String) throws {
    let folder = clipsFolder.appendingPathComponent(id, isDirectory: true)
    if FileManager.default.fileExists(atPath: folder.path) {
      try FileManager.default.removeItem(at: folder)
    }
  }

  // MARK: - Reading

  func inspect(_ url: URL) async throws -> VideoInfo {
    let (asset, _, _) = try await open(url)
    let duration = try await asset.load(.duration).seconds
    guard duration.isFinite, duration > 0 else {
      throw CutterError.unreadable.exception
    }
    let thumb = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).jpg")
    let hasThumb = await writeThumbnail(of: asset, at: min(1, duration / 2), to: thumb)
    let info = VideoInfo()
    info.duration = duration
    info.size = Double(Self.fileSize(url))
    info.thumb = hasThumb ? thumb.absoluteString : nil
    return info
  }

  /// Walks back from `seconds` to the closest sample that can start a clip on its own.
  func keyframeBefore(_ url: URL, seconds: Double) async throws -> Double {
    let (_, track, timescale) = try await open(url)
    let time = CMTime(seconds: seconds, preferredTimescale: timescale)
    guard track.canProvideSampleCursors, let cursor = track.makeSampleCursor(presentationTimeStamp: time) else {
      return seconds
    }
    while true {
      let isKeyframe = cursor.currentSampleSyncInfo.sampleIsFullSync.boolValue
      if isKeyframe && cursor.presentationTimeStamp <= time {
        return cursor.presentationTimeStamp.seconds
      }
      if cursor.stepInDecodeOrder(byCount: -1) == 0 {
        return 0
      }
    }
  }

  private func open(_ url: URL) async throws -> (AVURLAsset, AVAssetTrack, CMTimeScale) {
    if let hit = lock.withLock({ cached }), hit.url == url {
      return (hit.asset, hit.track, hit.timescale)
    }
    let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
    guard let track = try? await asset.loadTracks(withMediaType: .video).first,
      let scale = try? await track.load(.naturalTimeScale) else {
      throw CutterError.unreadable.exception
    }
    // Fine enough to land on any frame of any common frame rate.
    let timescale = max(scale, 600)
    lock.withLock { cached = (url, asset, track, timescale) }
    return (asset, track, timescale)
  }

  // MARK: - Splitting

  func cancel() {
    let running: AVAssetExportSession? = lock.withLock {
      isCancelled = true
      return session
    }
    running?.cancelExport()
  }

  func split(
    _ url: URL,
    id: String,
    starts: [Double],
    ends: [Double],
    onProgress: @escaping (Int, Double) -> Void
  ) async throws -> [ClipInfo] {
    lock.withLock { isCancelled = false }

    let background = await BackgroundTime()
    let folder = Self.clipsFolder.appendingPathComponent(id, isDirectory: true)
    do {
      let clips = try await writeClips(url, id: id, folder: folder, starts: starts, ends: ends, onProgress: onProgress)
      await background.end()
      return clips
    } catch {
      try? FileManager.default.removeItem(at: folder)
      await background.end()
      throw error
    }
  }

  private func writeClips(
    _ url: URL,
    id: String,
    folder: URL,
    starts: [Double],
    ends: [Double],
    onProgress: @escaping (Int, Double) -> Void
  ) async throws -> [ClipInfo] {
    let (asset, _, timescale) = try await open(url)
    let duration = try await asset.load(.duration)

    let needed = Int64(Self.fileSize(url)) + 200_000_000
    let volume = try? Self.clipsFolder.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
    if let free = volume?.volumeAvailableCapacityForImportantUsage, free < needed {
      throw CutterError.noSpace.exception
    }
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

    var clips: [ClipInfo] = []
    for index in starts.indices {
      // Same conversion for the end of a part and the start of the next: no gap, no overlap.
      let start = CMTime(seconds: starts[index], preferredTimescale: timescale)
      let isLast = index == starts.count - 1
      let end = isLast ? duration : CMTime(seconds: ends[index], preferredTimescale: timescale)

      let name = String(format: "partie-%03d", index + 1)
      let clipUrl = try await export(
        asset,
        range: CMTimeRange(start: start, end: end),
        to: folder.appendingPathComponent(name),
        preferMp4: url.pathExtension.lowercased() == "mp4"
      ) { onProgress(index, $0) }

      let thumbName = "\(name).jpg"
      let hasThumb = await writeThumbnail(
        of: AVURLAsset(url: clipUrl), at: 0.1, to: folder.appendingPathComponent(thumbName))
      let clip = ClipInfo()
      clip.file = "\(id)/\(clipUrl.lastPathComponent)"
      clip.thumb = hasThumb ? "\(id)/\(thumbName)" : nil
      clip.duration = (end - start).seconds
      clips.append(clip)
      onProgress(index, 1)
    }
    return clips
  }

  private func export(
    _ asset: AVAsset,
    range: CMTimeRange,
    to base: URL,
    preferMp4: Bool,
    onProgress: @escaping (Double) -> Void
  ) async throws -> URL {
    guard let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetPassthrough) else {
      throw CutterError.unreadable.exception
    }
    let types: [AVFileType] = await withCheckedContinuation { continuation in
      session.determineCompatibleFileTypes { continuation.resume(returning: $0) }
    }
    let type: AVFileType = preferMp4 && types.contains(.mp4) ? .mp4 : .mov
    let output = base.appendingPathExtension(type == .mp4 ? "mp4" : "mov")

    session.outputURL = output
    session.outputFileType = type
    session.timeRange = range

    let alreadyCancelled: Bool = lock.withLock {
      self.session = session
      return isCancelled
    }
    if alreadyCancelled {
      throw CutterError.cancelled.exception
    }

    let ticker = Task {
      while !Task.isCancelled {
        onProgress(Double(session.progress))
        try? await Task.sleep(nanoseconds: 60_000_000)
      }
    }
    await session.export()
    ticker.cancel()
    let cancelled: Bool = lock.withLock {
      self.session = nil
      return isCancelled
    }

    if cancelled {
      throw CutterError.cancelled.exception
    }
    guard session.status == .completed else {
      switch (session.error as? AVError)?.code {
      case .operationInterrupted?: throw CutterError.interrupted.exception
      case .diskFull?: throw CutterError.noSpace.exception
      default: throw CutterError.unreadable.exception
      }
    }
    return output
  }

  // MARK: - Files

  private func writeThumbnail(of asset: AVAsset, at seconds: Double, to url: URL) async -> Bool {
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    generator.maximumSize = CGSize(width: 480, height: 480)
    let time = CMTime(seconds: seconds, preferredTimescale: 600)
    guard let image = try? await generator.image(at: time).image,
      let data = UIImage(cgImage: image).jpegData(compressionQuality: 0.8) else {
      return false
    }
    return (try? data.write(to: url)) != nil
  }

  private static func fileSize(_ url: URL) -> Int {
    (try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
  }
}
