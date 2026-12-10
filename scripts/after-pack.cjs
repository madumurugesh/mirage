const path = require('node:path');
const { rcedit } = require('rcedit');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const icoPath = path.resolve(__dirname, '../build/icon.ico');
  await rcedit(exePath, {
    icon: icoPath,
    'product-version': context.packager.appInfo.version,
    'file-version': context.packager.appInfo.version,
    'version-string': {
      ProductName: context.packager.appInfo.productName,
      FileDescription: 'Mirage Offline Inventory Manager'
    }
  });
};
