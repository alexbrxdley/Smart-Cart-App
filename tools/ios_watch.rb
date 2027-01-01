# Adds Smart Cart for Apple Watch (native/ios/Watch) to the iPhone project: the watch app, put inside the phone app, and the
# phone's side of the link. Run after tools/ios_widgets.rb.
require "xcodeproj"
require "json"
path = "ios/App/App.xcodeproj"
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == "App" }
main = app.build_configurations.first.build_settings
id = JSON.parse(File.read("capacitor.config.json"))["appId"]
watch = project.new_target(:application, "SmartCartWatch", :watchos, "10.0", nil, :swift)
group = project.main_group.new_group("Watch", "../../native/ios/Watch/App")
watch.add_file_references(Dir["native/ios/Watch/App/*.swift"].sort.map { |f| group.new_file(File.basename(f)) })
watch.resources_build_phase.add_file_reference(group.new_file("Assets.xcassets"))
watch.frameworks_build_phase.clear
watch.build_configurations.each do |c|
  c.build_settings.merge!(
    "PRODUCT_NAME" => "$(TARGET_NAME)", "PRODUCT_BUNDLE_IDENTIFIER" => id + ".watchkitapp", "PHONE_APP_ID" => id, "SDKROOT" => "watchos", "SUPPORTED_PLATFORMS" => "watchos watchsimulator",
    "INFOPLIST_FILE" => "../../native/ios/Watch/App/Info.plist", "GENERATE_INFOPLIST_FILE" => "NO", "CODE_SIGN_ENTITLEMENTS" => "../../native/ios/Watch/App/Watch.entitlements", "SWIFT_VERSION" => "5.0", "WATCHOS_DEPLOYMENT_TARGET" => "10.0",
    "TARGETED_DEVICE_FAMILY" => "4", "SKIP_INSTALL" => "YES", "CODE_SIGN_STYLE" => "Automatic", "ASSETCATALOG_COMPILER_APPICON_NAME" => "AppIcon",
    "MARKETING_VERSION" => main["MARKETING_VERSION"], "CURRENT_PROJECT_VERSION" => main["CURRENT_PROJECT_VERSION"], "LD_RUNPATH_SEARCH_PATHS" => "$(inherited) @executable_path/Frameworks"
  )
end
app.add_dependency(watch)
embed = app.new_copy_files_build_phase("Embed Watch Content")
embed.symbol_dst_subfolder_spec = :products_directory
embed.dst_path = "$(CONTENTS_FOLDER_PATH)/Watch"
embed.add_file_reference(watch.product_reference).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
phone = project.main_group.new_group("WatchLink", "../../native/ios/Watch/Phone")
app.add_file_references(Dir["native/ios/Watch/Phone/*.swift"].sort.map { |f| phone.new_file(File.basename(f)) })
project.save
puts "Apple Watch app added"
