# Smart Cart native app: icons, widgets and notifications

Everything here is for the App Store / Google Play version, built with Capacitor from this same web app.
The web app already talks to all of it (`js/native.js`); in a browser it simply skips it.
You need a Mac with Xcode for iPhone, and Android Studio for Android.

## 1. Make the native projects (once)

1. Open Terminal in your `Smart-Cart-App` folder (the one GitHub Desktop made for the repository).
2. Run `npm install`, then `npx cap add ios`, then `npx cap add android`.
3. Run `npm run www`, then `npx cap sync`. This creates the `ios/` and `android/` folders.

## 1b. Permissions (once; without these the store build crashes or is rejected)

**iPhone:** in Xcode, click **App** (the blue project icon, top left) → the **App** target → the **Info** tab. Under
**Custom iOS Target Properties**, hover any row, click **+** and add these three (type String), then save:

| Key | Value |
| --- | --- |
| Privacy - Camera Usage Description | Smart Cart uses the camera to scan barcodes, receipts, your fridge and your meals. |
| Privacy - Photo Library Usage Description | Smart Cart can read a photo you pick of a barcode, receipt, fridge or meal. |
| Privacy - Motion Usage Description | Lets the Spatial look's 3D logo tilt as you tilt your phone. |

**Android:** open `android/app/src/main/AndroidManifest.xml` and make sure these two lines are just above `<application`:
`<uses-permission android:name="android.permission.CAMERA" />` and
`<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`. Save.

That's the end of this part.

## 2. App icon

**iPhone (light, dark and tinted, iOS 18+)**
1. In Xcode, open `ios/App/App.xcworkspace`.
2. In the left sidebar open **App → App → Assets**, and delete the existing **AppIcon**.
3. Drag the folder `native/ios/AppIcon.appiconset` into Assets.
   - Light: the lime S on the black gradient (`icon-1024.png`, opaque, as the App Store requires).
   - Dark: the transparent lime S (`icon-1024-dark.png`); iOS puts its own dark backdrop behind it.
   - Tinted: a one-color S (`icon-1024-tinted.png`) that iOS tints to match the Home Screen.

**Android**
1. Copy everything inside `native/android/res/` into `android/app/src/main/res/` (say yes to replacing files).
2. That gives the adaptive icon (black gradient + lime S), the themed one-color icon (Android 13+) and the white notification icon `ic_stat_smart_cart`.

## 3. Notifications

Already wired: `@capacitor/local-notifications` (in package.json) schedules every reminder on the phone itself,
at the exact minute, with buttons (Add to list, Open list, Snooze). Nothing else to set up.
On iPhone, people are asked for permission the first time they turn reminders on.

## 4. Deep links (widgets and notification taps open the right screen)

1. iPhone: in Xcode select the **App** target → **Info** → **URL Types** → **+**. Identifier `com.smartcart.app`, URL Schemes `smartcart`.
2. Android: open `android/app/src/main/AndroidManifest.xml`. Inside the main `<activity>`, add:
   ```xml
   <intent-filter>
     <action android:name="android.intent.action.VIEW" />
     <category android:name="android.intent.category.DEFAULT" />
     <category android:name="android.intent.category.BROWSABLE" />
     <data android:scheme="smartcart" />
   </intent-filter>
   ```

## 5. iPhone widgets

1. In Xcode: **File → New → Target → Widget Extension**. Name it `SmartCartWidgets`, untick "Include Configuration App Intent", Finish, then Activate.
2. Delete the Swift files Xcode made in the new `SmartCartWidgets` folder, and drag in `native/ios/SmartCartWidgets/SmartCartWidgets.swift` and `native/ios/SmartCartWidgets/Assets.xcassets` (tick the SmartCartWidgets target).
3. Drag `native/ios/App/WidgetBridgePlugin.swift` and `native/ios/App/MainViewController.swift` into the **App** folder (tick the App target).
4. Open **App → App → Main.storyboard**, click the view controller, open the Identity inspector (right side) and set **Class** to `MainViewController`.
5. Select the **App** target → **Signing & Capabilities** → **+ Capability** → **App Groups** → **+** → `group.com.smartcart.app`.
6. Do step 5 again for the **SmartCartWidgets** target, with the same group.
7. Run the app once, then long-press the Home Screen → **Edit → Add Widget → Smart Cart**. Widgets: Today, Shopping list, Deals & running low, Next up, Grocery budget, plus two Lock Screen widgets.

## 6. Android widgets

1. Copy `native/android/java/WidgetBridgePlugin.kt` and `native/android/java/SmartCartWidget.kt` into `android/app/src/main/java/com/smartcart/app/`.
2. Open `android/app/src/main/java/com/smartcart/app/MainActivity.java` and make it:
   ```java
   public class MainActivity extends BridgeActivity {
     @Override public void onCreate(Bundle savedInstanceState) { registerPlugin(WidgetBridgePlugin.class); super.onCreate(savedInstanceState); }
   }
   ```
3. In `AndroidManifest.xml`, inside `<application>`, add:
   ```xml
   <receiver android:name=".TodayWidget" android:exported="false"><intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
     <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_today_info" /></receiver>
   <receiver android:name=".ListWidget" android:exported="false"><intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
     <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_list_info" /></receiver>
   ```
4. Android Studio may ask to add Kotlin to the project: say yes.
5. Run the app once, then long-press the Home Screen → **Widgets → Smart Cart**.

These native files haven't been built in Xcode or Android Studio yet, so expect small fixes the first time you compile.

## Rebuilding the icons

All icons come from one drawing of the lime S: `python3 tools/build_icons.py` (needs `pip install playwright pillow` and `playwright install chromium`).
