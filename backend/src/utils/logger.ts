import morgan from 'morgan';

// 'dev' is a colorized, human-skimmable one-liner meant for a live terminal;
// 'combined' (Apache common log format, includes remote addr/referrer/UA) is
// what production log aggregators expect to parse.
export const logger = morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev');
