import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widget/android/handler';

registerWidgetTaskHandler(widgetTaskHandler);
