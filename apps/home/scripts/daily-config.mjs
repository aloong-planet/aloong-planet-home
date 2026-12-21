import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const releaseDir='.wrangler/daily-release';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function dailyId(config,databases) {
  const [visitors,daily]=config.d1_databases;
  const matches=databases.filter(db=>db.name===daily.database_name);
  const id=matches[0]?.uuid;
  if (matches.length!==1 || !uuid.test(id) || id===visitors.database_id ||
      daily.database_name!=='aloong-planet-ai-daily') throw Error('Expected a separate, existing aloong-planet-ai-daily D1 database.');
  return id;
}

// Pages needs a standard config filename in its working directory. Resolve its ID in a separate
// directory so the local dev config and production bindings can never get exchanged by a failed deploy.
export function configurations(config,id) {
  const [visitors,local]=config.d1_databases;
  if (local.binding!=='AI_DAILY' || local.database_name!=='aloong-planet-ai-daily' ||
      local.migrations_dir!=='daily-migrations' || visitors.database_id===id ||
      !uuid.test(id)) throw Error('Invalid AI Daily binding');
  const daily={...local,database_id:id,migrations_dir:'../../daily-migrations'};
  return {...config,$schema:undefined,pages_build_output_dir:'../../dist',
    d1_databases:[{...visitors,migrations_dir:'../../migrations'},daily]};
}

if (import.meta.url===pathToFileURL(process.argv[1]||'').href) {
  const id=process.argv[2];
  if (!uuid.test(id)) throw Error('A verified database ID is required.');
  const pages=configurations(JSON.parse(readFileSync('wrangler.jsonc','utf8')),id);
  mkdirSync(releaseDir,{recursive:true});
  writeFileSync(releaseDir+'/wrangler.jsonc',JSON.stringify(pages,null,2));
}
