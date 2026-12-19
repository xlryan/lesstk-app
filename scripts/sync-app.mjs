import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';
import { validateAll } from './validate.mjs';

const root = path.resolve(import.meta.dirname, '..');
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { codex: { type: 'boolean' }, source: { type: 'string' } },
});
const [slug] = positionals;
if (positionals.length !== 1 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: npm run sync:app -- <slug> [--source /path/to/app] [--codex]');
  process.exit(1);
}
const folder = slug === 'mood' ? 'lesstk_mood' : slug;
const sibling = path.resolve(root, '..', folder);
const workspace = path.join(homedir(), 'TODO', 'lesstk', 'apps', slug);
const sourcePath = values.source !== undefined
  ? path.resolve(root, values.source)
  : existsSync(path.join(sibling, '.git')) ? sibling : workspace;
if (!existsSync(sourcePath) || !statSync(sourcePath).isDirectory() ||
    !existsSync(path.join(sourcePath, '.git')) || realpathSync(sourcePath) === root) {
  console.error('Expected a separate app repository at ' + sourcePath + '. Set --source to its root.');
  process.exit(1);
}
const { apps, errors } = validateAll();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const app = apps.find(item => item.slug === slug);
const order = app?.order ?? Math.max(...apps.map(item => item.order)) + 1;
const manifest = 'content/apps/' + slug + '.json';
const prompt = `请将 ${realpathSync(sourcePath)} 的产品信息同步到官网 ${root}。
产品仓库只读。先检查两个仓库的工作区和 AGENTS.md，保留未提交的修改。阅读官网 docs/INTEGRATION.md、content/apps/ai-server.json ${app ? '和 ' + manifest : ''}。
${app ? '更新 ' + app.name : '首次接入'}，slug 为 ${slug}，order 为 ${order}。只改官网 ${manifest} 和 content/assets/${slug}/。不手改 public/，不提交、推送或部署。
1. 对照工程配置、语言资源、源码、测试结果、权限与隐私清单、StoreKit、ReleaseAssets，以及 App Store 公开页面${app?.appStoreUrl ? ' ' + app.appStoreUrl : ''}。先核实商店 ID、版本和可下载状态。商店版本与开发分支分开判断，提审、测试配置和宣传草稿均不能证明上线。${app?.productUrl ? '另核对独立官网 ' + app.productUrl + ' 的销售、授权、隐私与分发状态。独立官网链接写入 productUrl，开发中不得提供测试安装包、测试支付或虚构商店链接。' : ''}
2. 保持官网英文风格。聚焦真实使用场景，核实免费和付费边界、数据去向、可选同步和导出，补上用户会问的 FAQ。无证据的功能不写入已发布能力。无法确认新版本时保留已核实的线上信息，列出待核实项。首次接入未上架产品时 appStoreUrl 留空。
3. 仅使用对应版本的正式图标和不含真实用户资料的示例截图。已有素材仍准确时复用。无可用素材时按规范降级。
4. 在官网运行 npm run check，核对 /apps/${slug}/、/privacy/#${slug}、/support/#${slug}、首页下载入口与 Beta 状态。汇报证据、差异、检查结果和待确认项。无变化时不要改写清单。`;

if (!values.codex) {
  console.log(prompt);
} else {
  const result = spawnSync('codex', [
    '--no-daemon', '--search', 'exec', '--cd', root, '--sandbox', 'workspace-write', '-',
  ], { cwd: root, input: prompt, stdio: ['pipe', 'inherit', 'inherit'] });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (!existsSync(path.join(root, manifest))) {
    console.error('No app manifest was produced: ' + manifest);
    process.exit(1);
  }
  const check = spawnSync('npm', ['run', 'check'], { cwd: root, stdio: 'inherit' });
  if (check.error) console.error(check.error.message);
  process.exitCode = check.status ?? 1;
}
