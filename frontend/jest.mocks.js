jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-vector-icons/FontAwesome5', () => 'Icon');
jest.mock('react-native-toast-message', () => {
  const Toast = () => null;
  Toast.show = jest.fn();
  Toast.hide = jest.fn();
  return Toast;
});
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: ({ children }) => children,
  Swipeable: ({ children }) => children,
  TouchableOpacity: 'TouchableOpacity',
}));
jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  if (!Reanimated.default) Reanimated.default = Reanimated;
  return Reanimated;
});
jest.mock('@react-native-community/netinfo', () => ({
  fetch: () => Promise.resolve({ isConnected: true }),
  addEventListener: () => () => {},
}));
jest.mock('react-native-print', () => ({
  print: () => Promise.resolve(),
  RNPrint: { print: () => Promise.resolve() },
}));
jest.mock('react-native-share', () => ({
  default: { open: () => Promise.resolve() },
  Share: { open: () => Promise.resolve() },
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), signIn: () => Promise.resolve({}), hasPlayServices: () => Promise.resolve(true) },
}));
jest.mock('@animatereactnative/marquee', () => 'Marquee');
jest.mock('@animatereactnative/stagger', () => 'Stagger');
jest.mock('@dr.pogodin/react-native-fs', () => ({
  RNFSManager: {},
  DocumentDirectoryPath: '',
  CachesDirectoryPath: '',
  writeFile: () => Promise.resolve(),
  readFile: () => Promise.resolve(''),
  exists: () => Promise.resolve(false),
  mkdir: () => Promise.resolve(),
}));
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: () => Promise.resolve({ didCancel: true }),
  launchCamera: () => Promise.resolve({ didCancel: true }),
}));
jest.mock('react-native-image-crop-picker', () => ({
  openPicker: () => Promise.reject({ code: 'E_PICKER_CANCELLED' }),
  openCropper: () => Promise.reject({ code: 'E_PICKER_CANCELLED' }),
  clean: () => Promise.resolve(),
  cleanSingle: () => Promise.resolve(),
}));
jest.mock('react-native-keychain', () => ({
  setGenericPassword: () => Promise.resolve(true),
  getGenericPassword: () => Promise.resolve(false),
  resetGenericPassword: () => Promise.resolve(true),
}));
jest.mock('@react-native-camera-roll/camera-roll', () => ({
  CameraRoll: { save: () => Promise.resolve('') },
}));
jest.mock('react-native-video', () => 'Video');
jest.mock('react-native-webview', () => 'WebView');
jest.mock('react-native-view-shot', () => 'ViewShot');
jest.mock('lottie-react-native', () => 'Lottie');
jest.mock('@lottiefiles/dotlottie-react', () => ({
  DotLottieReact: () => null,
}));
jest.mock('react-native-reanimated-carousel', () => 'Carousel');