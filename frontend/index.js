/**
 * @format
 */

import './src/utils/consoleGuard';
import { AppRegistry } from 'react-native';
import App from './src/app/App';
import { name as appName } from './app.json';
import { setupBackgroundHandler } from './src/services/notification/firebaseMessaging';

setupBackgroundHandler();

AppRegistry.registerComponent(appName, () => App);