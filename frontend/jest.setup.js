global.__DEV__ = true;
global.__RCTProfileIsProfiling = false;
global.__BUNDLE_START_TIME__ = Date.now();
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true;