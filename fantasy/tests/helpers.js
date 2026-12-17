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


async function openCodesDialog(dom) {
  const doc = dom.window.document;
  doc.getElementById('codes').click();
  await Promise.resolve();
  return doc.getElementById('cards-input-dialog').shadowRoot;
}

async function submitCodes(dom, value) {
  const root = await openCodesDialog(dom);
  root.getElementById('input').value = value;
  root.getElementById('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await Promise.resolve();
}

async function cancelCodes(dom) {
  const root = await openCodesDialog(dom);
  root.getElementById('cancel').click();
  await Promise.resolve();
}

async function openResetDialog(dom) {
  const doc = dom.window.document;
  doc.getElementById('reset').click();
  await Promise.resolve();
  return doc.getElementById('reset-confirm-dialog').shadowRoot;
}

async function confirmReset(dom) {
  const root = await openResetDialog(dom);
  root.getElementById('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await Promise.resolve();
}

async function cancelReset(dom) {
  const root = await openResetDialog(dom);
  root.getElementById('cancel').click();
  await Promise.resolve();
}

module.exports = {
  APP_ROOT,
  INDEX_FILE,
  waitForLoad,
  loadAppFromFile,
  loadAppFromUrl,
  dispatch,
  waitForOptimization,
  openCodesDialog,
  submitCodes,
  cancelCodes,
  openResetDialog,
  confirmReset,
  cancelReset,
};
