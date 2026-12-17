import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALLOWED_FREE_MODELS,
  BLOCKED_PAID_MODELS,
  analyzeTopicWithFreeRouter,
  auditZeroCostImageProviders,
  critiqueCharacterArtDirectionWithFreeRouter,
  generateStoryboardWithFreeRouter,
  getUsageLog,
  humanizeScriptWithFreeRouter,
  runFreeTierProbe,
  validateSvgSecurity,
} from './server/zeroCostRouter.ts';
import { validateScientificMeaningLock } from './src/humanizer/turkishHumanizerEngine.ts';
import type {
  HumanizerIntensity,
  NarrativeStyleId,
  PackageDependencyItem,
  ScientificClaim,
  SystemStatusResponse,
} from './src/shared/studioTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PACKAGE_METADATA: Record<string, { license: string; roleTr: string }> = {
  react: { license: 'MIT', roleTr: 'Bileşen tabanlı stüdyo arayüzü' },
  'react-dom': { license: 'MIT', roleTr: 'Tarayıcı DOM işleme katmanı' },
  'pixi.js': { license: 'MIT', roleTr: 'WebGL2 tabanlı yüksek hızlı 2D sahne ve karakter önizleme motoru' },
  '@google/genai': { license: 'Apache-2.0', roleTr: 'Sunucu taraflı ücretsiz Gemini API entegrasyonu' },
  'lucide-react': { license: 'ISC', roleTr: 'Stüdyo araç çubuğu ve gezinme simgeleri' },
  motion: { license: 'MIT', roleTr: 'Arayüz geçiş ve mikro etkileşim animasyonları' },
  express: { license: 'MIT', roleTr: 'API anahtarı korumalı sunucu geçidi ve yönlendirici' },
  dotenv: { license: 'BSD-2-Clause', roleTr: 'Sunucu ortam değişkeni yönetimi' },
  '@tailwindcss/vite': { license: 'MIT', roleTr: 'Tailwind CSS v4 derleme eklentisi' },
  '@vitejs/plugin-react': { license: 'MIT', roleTr: 'React hızlı derleme ve JSX dönüşümü' },
  vite: { license: 'MIT', roleTr: 'Geliştirme ve üretim paketleyici' },
  typescript: { license: 'Apache-2.0', roleTr: 'Statik tip güvenliği ve mimari doğrulama' },
  tsx: { license: 'MIT', roleTr: 'TypeScript sunucu çalışma ortamı' },
};

function loadInstalledPackages(): PackageDependencyItem[] {
  try {
    const pkgPath = path.resolve(__dirname, 'package.json');
    const raw = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const items: PackageDependencyItem[] = [];

    for (const [name, version] of Object.entries<string>(raw.dependencies ?? {})) {
      const meta = PACKAGE_METADATA[name] ?? {
        license: 'Doğrulanacak',
        roleTr: 'Çalışma zamanı bağımlılığı',
      };
      items.push({ name, version, category: 'runtime', ...meta });
    }
    for (const [name, version] of Object.entries<string>(raw.devDependencies ?? {})) {
      const meta = PACKAGE_METADATA[name] ?? {
        license: 'MIT / Apache-2.0',
        roleTr: 'Geliştirme ve derleme aracı',
      };
      items.push({ name, version, category: 'dev', ...meta });
    }
    return items;
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/system/status', (_req, res) => {
    const payload: SystemStatusResponse = {
      appName: 'VetShort Lab',
      phase: 'Humanized Storytelling Engine + Code Engine Adaptasyonu',
      nodeVersion: process.version,
      apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
      zeroCostPolicyEnforced: true,
      activeDefaultModel: 'gemini-4-hydrogen',
      fallbackFreeModel: 'gemini-3.5-flash-lite',
      allowedModels: ALLOWED_FREE_MODELS,
      blockedPaidModels: BLOCKED_PAID_MODELS,
      usageLog: getUsageLog(),
      packages: loadInstalledPackages(),
    };
    res.json(payload);
  });

  app.post('/api/router/probe', async (req, res) => {
    const requestedModel = typeof req.body?.model === 'string' ? req.body.model : 'gemini-4-hydrogen';
    const result = await runFreeTierProbe(requestedModel);
    const statusCode = result.ok ? 200 : result.routedModel === 'BLOCKED' ? 403 : 502;
    res.status(statusCode).json(result);
  });

  app.post('/api/director/analyze-topic', async (req, res) => {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const requestedModel = typeof req.body?.model === 'string' ? req.body.model : 'gemini-4-hydrogen';
    if (!topic || topic.length < 4) {
      res.status(400).json({ ok: false, error: 'Lütfen analiz için en az 4 karakterlik bir konu girin.' });
      return;
    }
    const result = await analyzeTopicWithFreeRouter(topic, requestedModel);
    const statusCode = result.ok ? 200 : result.routedModel === 'BLOCKED' ? 403 : 502;
    res.status(statusCode).json(result);
  });

  app.post('/api/director/generate-storyboard', async (req, res) => {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const targetSpecies =
      req.body?.targetSpecies === 'dog' || req.body?.targetSpecies === 'mixed'
        ? req.body.targetSpecies
        : 'cat';
    const requestedModel = typeof req.body?.model === 'string' ? req.body.model : 'gemini-4-hydrogen';
    if (!topic || topic.length < 4) {
      res.status(400).json({ ok: false, error: 'Lütfen en az 4 karakterlik bir konu girin.' });
      return;
    }
    const result = await generateStoryboardWithFreeRouter(topic, targetSpecies, requestedModel);
    const statusCode = result.ok ? 200 : result.routedModel === 'BLOCKED' ? 403 : 502;
    res.status(statusCode).json(result);
  });

  app.post('/api/humanizer/process', async (req, res) => {
    const topicId = typeof req.body?.topicId === 'string' ? req.body.topicId : `custom_${Date.now()}`;
    const topicTr = typeof req.body?.topicTr === 'string' ? req.body.topicTr.trim() : '';
    const originalScript = typeof req.body?.originalScript === 'string' ? req.body.originalScript.trim() : '';
    const scientificClaims = Array.isArray(req.body?.scientificClaims)
      ? (req.body.scientificClaims as ScientificClaim[])
      : [];
    const intensity: HumanizerIntensity =
      req.body?.intensity === 'hafif' || req.body?.intensity === 'guclu'
        ? req.body.intensity
        : 'dengeli';
    const narrativeStyle = typeof req.body?.narrativeStyle === 'string'
      ? (req.body.narrativeStyle as NarrativeStyleId)
      : undefined;
    const brandReferences = Array.isArray(req.body?.brandReferences)
      ? (req.body.brandReferences as string[])
      : undefined;
    const requestedModel = typeof req.body?.model === 'string' ? req.body.model : 'gemini-4-hydrogen';

    if (!topicTr || originalScript.length < 20) {
      res.status(400).json({
        ok: false,
        error: 'Konu başlığı ve en az 20 karakterlik orijinal senaryo metni zorunludur.',
      });
      return;
    }

    const result = await humanizeScriptWithFreeRouter({
      topicId,
      topicTr,
      originalScript,
      scientificClaims,
      intensity,
      narrativeStyle,
      brandReferences,
      requestedModel,
    });
    const statusCode = result.ok ? 200 : result.routedModel === 'BLOCKED' ? 403 : 502;
    res.status(statusCode).json(result);
  });

  app.post('/api/humanizer/validate-meaning', (req, res) => {
    const humanizedScript =
      typeof req.body?.humanizedScript === 'string' ? req.body.humanizedScript : '';
    const scientificClaims = Array.isArray(req.body?.scientificClaims)
      ? (req.body.scientificClaims as ScientificClaim[])
      : [];
    const status = validateScientificMeaningLock(humanizedScript, scientificClaims);
    res.status(200).json(status);
  });

  app.post('/api/security/validate-svg', (req, res) => {
    const svg = typeof req.body?.svg === 'string' ? req.body.svg : '';
    const report = validateSvgSecurity(svg);
    res.status(report.safe ? 200 : 400).json(report);
  });

  app.get('/api/characters/image-providers', (_req, res) => {
    const manifestPath = path.resolve(__dirname, 'backups/characters_v1/BACKUP_MANIFEST.json');
    const backupVerified = fs.existsSync(manifestPath);
    res.json(auditZeroCostImageProviders(backupVerified));
  });

  app.post('/api/characters/art-director-critique', async (req, res) => {
    const variantId = typeof req.body?.variantId === 'string' ? req.body.variantId : 'A_premium_cartoon';
    const customPromptTr = typeof req.body?.customPromptTr === 'string' ? req.body.customPromptTr : undefined;
    const requestedModel = typeof req.body?.model === 'string' ? req.body.model : 'gemini-4-hydrogen';
    const result = await critiqueCharacterArtDirectionWithFreeRouter({
      variantId,
      customPromptTr,
      requestedModel,
    });
    const statusCode = result.ok ? 200 : result.routedModel === 'BLOCKED' ? 403 : 502;
    res.status(statusCode).json(result);
  });

  const auditExportDir = path.resolve(__dirname, 'exports', 'character_visual_audit');
  app.use('/exports/character_visual_audit', express.static(auditExportDir));

  app.get('/api/exports/download/:fileName', (req, res) => {
    const rawName = typeof req.params.fileName === 'string' ? req.params.fileName : '';
    const safeName = path.basename(rawName);
    if (!safeName || safeName !== rawName || safeName.includes('..')) {
      res.status(400).json({ ok: false, error: 'Geçersiz dosya adı.' });
      return;
    }

    const absPath = path.resolve(auditExportDir, safeName);
    if (!absPath.startsWith(auditExportDir + path.sep) || !fs.existsSync(absPath)) {
      res.status(404).json({ ok: false, error: 'İstenen dışa aktarım dosyası bulunamadı.' });
      return;
    }

    const ext = path.extname(safeName).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.svg'
        ? 'image/svg+xml; charset=utf-8'
        : ext === '.mp4'
        ? 'video/mp4'
        : ext === '.json'
        ? 'application/json; charset=utf-8'
        : 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(absPath);
  });

  app.get('/api/exports/audit-manifest', (_req, res) => {
    const manifestPath = path.join(auditExportDir, 'AUDIT_EXPORT_MANIFEST.json');
    if (!fs.existsSync(manifestPath)) {
      res.status(404).json({
        ok: false,
        error: 'AUDIT_EXPORT_MANIFEST.json henüz oluşturulmamış.',
        files: [],
      });
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
        generatedAt?: string;
        exportDir?: string;
        zeroCostPolicyEnforced?: boolean;
        masterTimelinePreserved?: boolean;
        files?: Array<{
          key: string;
          itemNumber: string;
          labelTr: string;
          format: string;
          fileName: string;
          publicUrl: string;
          bytes: number;
          widthPx?: number;
          heightPx?: number;
        }>;
        honestAssetInventory?: unknown;
      };
      const verifiedFiles = (raw.files ?? []).map((entry) => {
        const absPath = path.join(auditExportDir, entry.fileName);
        const exists = fs.existsSync(absPath);
        const actualBytes = exists ? fs.statSync(absPath).size : 0;
        return {
          ...entry,
          exists,
          bytes: actualBytes,
        };
      });
      res.json({
        ok: true,
        ...raw,
        files: verifiedFiles,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Manifest okunamadı.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`VetShort Lab sunucusu http://0.0.0.0:${port} adresinde çalışıyor.`);
  });
}

startServer();
