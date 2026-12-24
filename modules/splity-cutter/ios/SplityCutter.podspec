Pod::Spec.new do |s|
  s.name           = 'SplityCutter'
  s.version        = '1.0.0'
  s.summary        = 'Splits videos without re-encoding'
  s.description    = 'Passthrough splitting with AVFoundation, and ordered saving to Photos'
  s.license        = 'MIT'
  s.author         = 'Splity'
  s.homepage       = 'https://example.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVFoundation', 'Photos', 'UIKit'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
