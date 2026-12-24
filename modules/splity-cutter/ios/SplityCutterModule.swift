import AVFoundation
import ExpoModulesCore
import Photos

public final class SplityCutterModule: Module {
  private let cutter = VideoCutter()

  public func definition() -> ModuleDefinition {
    Name("SplityCutter")

    Events("onSplitProgress", "onSaveProgress")

    /// Folder that holds every split. Read at each launch: iOS changes it on app updates.
    Constant("clipsUrl") { () -> String in
      VideoCutter.clipsFolder.absoluteString
    }

    AsyncFunction("inspect") { (url: URL) async throws -> VideoInfo in
      try await self.cutter.inspect(url)
    }

    AsyncFunction("keyframeBefore") { (url: URL, seconds: Double) async throws -> Double in
      try await self.cutter.keyframeBefore(url, seconds: seconds)
    }

    AsyncFunction("split") { (url: URL, id: String, starts: [Double], ends: [Double]) async throws -> [ClipInfo] in
      try await self.cutter.split(url, id: id, starts: starts, ends: ends) { [weak self] index, progress in
        self?.sendEvent("onSplitProgress", ["index": index, "progress": progress])
      }
    }

    Function("cancel") {
      self.cutter.cancel()
    }

    AsyncFunction("deleteSplit") { (id: String) in
      try VideoCutter.deleteSplit(id)
    }

    AsyncFunction("saveToPhotos") { (files: [String]) async throws -> Void in
      try await self.saveToPhotos(files)
    }
  }

  /// Adds the clips one at a time, with increasing dates, so Photos lists them in order.
  private func saveToPhotos(_ files: [String]) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else {
      throw CutterError.photosDenied.exception
    }
    let firstDate = Date().addingTimeInterval(-Double(files.count))
    for (index, file) in files.enumerated() {
      let url = VideoCutter.clipsFolder.appendingPathComponent(file)
      try await PHPhotoLibrary.shared().performChanges {
        let request = PHAssetCreationRequest.forAsset()
        request.addResource(with: .video, fileURL: url, options: nil)
        request.creationDate = firstDate.addingTimeInterval(Double(index))
      }
      sendEvent("onSaveProgress", ["done": index + 1])
    }
  }
}
