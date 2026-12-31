import { convert } from './convert';
self.onmessage = ({ data }) => {
  try {
    self.postMessage(convert(data.source, data.sep, data.safe, data.format));
  } catch (e) {
    self.postMessage({ error: e instanceof SyntaxError ? 'json' : (e as Error).message });
  }
};
