import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'out');
const extensionDir = path.join(rootDir, 'public', 'extension');
const uiDir = path.join(extensionDir, 'ui');
const assetsDest = path.join(extensionDir, 'next-assets');
const manifestPath = path.join(extensionDir, 'manifest.json');
const htmlFilesToCopy = ['index.html', '404.html', '_not-found.html'];
const log = (message) => {
  console.info(`🧩 ${message}`);
};

const ensureOutDir = async () => {
  try {
    const stats = await fs.stat(outDir);
    if (!stats.isDirectory()) {
      throw new Error();
    }
  } catch (error) {
    throw new Error('A pasta "out" não foi encontrada. Execute "npm run build" antes deste script.');
  }
};

const copyStaticHtml = async () => {
  await fs.rm(uiDir, { recursive: true, force: true });
  await fs.mkdir(uiDir, { recursive: true });

  const copiedFiles = [];

  for (const file of htmlFilesToCopy) {
    const source = path.join(outDir, file);
    try {
      await fs.access(source);
      const target = path.join(uiDir, file);
      const html = await fs.readFile(source, 'utf8');
      await fs.writeFile(target, html, 'utf8');
      copiedFiles.push(target);
    } catch (error) {
      // ignora arquivos inexistentes
    }
  }

  if (copiedFiles.length === 0) {
    throw new Error('Nenhum arquivo HTML exportado foi encontrado em "out".');
  }

  return copiedFiles;
};

const copyNextAssets = async () => {
  const assetsSrc = path.join(outDir, '_next');
  try {
    const stats = await fs.stat(assetsSrc);
    if (!stats.isDirectory()) {
      throw new Error();
    }
  } catch (error) {
    throw new Error('A pasta "out/_next" não foi encontrada. Garanta que o build do Next gerou os assets corretamente.');
  }

  await fs.rm(assetsDest, { recursive: true, force: true });

  if (typeof fs.cp === 'function') {
    await fs.cp(assetsSrc, assetsDest, { recursive: true });
  } else {
    const copyRecursive = async (src, dest) => {
      const stats = await fs.stat(src);
      if (stats.isDirectory()) {
        await fs.mkdir(dest, { recursive: true });
        const entries = await fs.readdir(src);
        await Promise.all(entries.map((entry) => copyRecursive(path.join(src, entry), path.join(dest, entry))));
      } else {
        await fs.copyFile(src, dest);
      }
    };

    await copyRecursive(assetsSrc, assetsDest);
  }
};

let inlineCounter = 0;

const normalizeNextAssetPath = (value) => value.replace(/\/_next\//g, '/next-assets/');

const transformHtml = (htmlSource, relativeDir) => {
  const scripts = [];
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let result = '';
  let lastIndex = 0;

  let match;
  while ((match = scriptRegex.exec(htmlSource)) !== null) {
    const [fullMatch, rawAttrs = '', rawBody = ''] = match;
    result += normalizeNextAssetPath(htmlSource.slice(lastIndex, match.index));

    const hasSrc = /\bsrc\s*=/.test(rawAttrs);
    const normalizedAttrs = normalizeNextAssetPath(rawAttrs);

    if (hasSrc) {
      result += `<script${normalizedAttrs}>${normalizeNextAssetPath(rawBody)}</script>`;
    } else {
      const cleaned = rawBody.trim();
      if (cleaned.length === 0) {
        result += `<script${normalizedAttrs}></script>`;
      } else {
        inlineCounter += 1;
        const fileName = `inline-${inlineCounter}.js`;
        const relativePath = relativeDir && relativeDir !== '.' ? `${relativeDir}/${fileName}` : fileName;
        scripts.push({ fileName, content: cleaned, relativeDir });
        result += `<script${normalizedAttrs} src="/next-assets/inline/${relativePath}"></script>`;
      }
    }

    lastIndex = match.index + fullMatch.length;
  }

  result += normalizeNextAssetPath(htmlSource.slice(lastIndex));

  return { html: result, scripts };
};

const transformAndCopyHtml = async () => {
  await fs.rm(uiDir, { recursive: true, force: true });
  await fs.mkdir(uiDir, { recursive: true });

  const scripts = [];

  await Promise.all(
    htmlFilesToCopy.map(async (file) => {
      const source = path.join(outDir, file);
      try {
        const stats = await fs.stat(source);
        if (!stats.isFile()) {
          return;
        }
      } catch {
        return;
      }

      const relativeDir = path.dirname(file);
      const sourceHtml = await fs.readFile(source, 'utf8');
      const { html, scripts: collected } = transformHtml(sourceHtml, relativeDir);
      const target = path.join(uiDir, file);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, html, 'utf8');
      collected.forEach((entry) => scripts.push(entry));
    })
  );

  return scripts;
};

const writeInlineScripts = async (scripts) => {
  const inlineRoot = path.join(assetsDest, 'inline');
  await fs.rm(inlineRoot, { recursive: true, force: true });

  if (scripts.length === 0) {
    return;
  }

  await Promise.all(
    scripts.map(async ({ fileName, content, relativeDir }) => {
      const dir = path.join(inlineRoot, relativeDir && relativeDir !== '.' ? relativeDir : '');
      await fs.mkdir(dir, { recursive: true });
      const filePath = path.join(dir, fileName);
      await fs.writeFile(filePath, `${content}\n`, 'utf8');
    })
  );
};

const updateManifestCsp = async () => {
  const manifestRaw = await fs.readFile(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);

  const scriptSources = ["'self'", "'wasm-unsafe-eval'"];
  const styleSources = "style-src 'self' 'unsafe-inline'";
  const objectSources = "object-src 'self'";
  const baseUri = "base-uri 'self'";

  const policy = `${[`script-src ${scriptSources.join(' ')}`, styleSources, objectSources, baseUri].join('; ')};`;

  if (!manifest.content_security_policy) {
    manifest.content_security_policy = {};
  }

  manifest.content_security_policy.extension_pages = policy;

  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
};

const run = async () => {
  await ensureOutDir();
  log('Copiando arquivos HTML exportados...');
  log('Transferindo assets do Next para a pasta da extensão...');
  await copyNextAssets();

  log('Transformando HTML exportado e extraindo scripts inline...');
  const inlineScripts = await transformAndCopyHtml();

  log('Escrevendo arquivos JS gerados a partir de scripts inline...');
  await writeInlineScripts(inlineScripts);

  log('Atualizando CSP no manifest.json...');
  await updateManifestCsp();

  log('Preparo concluído. Agora recarregue a extensão no Chrome.');
};

run().catch((error) => {
  console.error('❌ Erro ao preparar assets da extensão:');
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
