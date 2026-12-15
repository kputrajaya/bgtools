const { JSDOM } = require('jsdom');
const path = require('node:path');

const APP_ROOT = path.join(__dirname, '..');
const INDEX_FILE = path.join(APP_ROOT, 'index.html');

function waitForLoad(dom) {
  return new Promise((resolve) => {
    if (dom.window.document.readyState === 'complete') {
      resolve();
    } else {
      dom.window.addEventListener('load', resolve);
    }
  });
}

async function loadAppFromFile() {
  const dom = await JSDOM.fromFile(INDEX_FILE, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
  });
  await waitForLoad(dom);
  return dom;
}

async function loadAppFromUrl(url) {
  const dom = await JSDOM.fromURL(url, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
  });
  await waitForLoad(dom);
  return dom;
}

function dispatch(dom, element, type) {
  element.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
}

async function waitForOptimization(dom, timeout = 15000) {
  const start = Date.now();
  while (dom.window.document.body.classList.contains('is-optimizing')) {
    if (Date.now() - start > timeout) {
      throw new Error('timed out waiting for optimization');
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

module.exports = {
  APP_ROOT,
  INDEX_FILE,
  waitForLoad,
  loadAppFromFile,
  loadAppFromUrl,
  dispatch,
  waitForOptimization,
};
