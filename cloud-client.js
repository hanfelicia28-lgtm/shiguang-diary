import { cloudConfig } from './cloud-config.js';
export const configured = Boolean(cloudConfig.url && cloudConfig.key);
let client;
export async function cloud() {
  if (!configured) throw new Error('手机记录本正在接通云端，请稍后再来。');
  if (!client) {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.8');
    client = createClient(cloudConfig.url, cloudConfig.key);
  }
  return client;
}
export const kinds = { daily: '日常', book: '读书', film: '电影', thought: '感想' };
export function check(result) { if (result.error) throw result.error; return result.data; }
