import 'server-only';
import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
export const configured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export async function supabase() {
  const jar=await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
    cookies:{getAll:()=>jar.getAll(),setAll(items){for(const {name,value,options} of items) {
      try {jar.set(name,value,options);} catch { /* Server components are read-only. */ }
    }}}
  });
}
export async function student() {
  const db=await supabase();
  const {data:{user}}=await db.auth.getUser();
  const verified=user?.email_confirmed_at &&
    user.identities?.some(i=>i.provider==='google' && i.identity_data?.email_verified === true &&
      i.identity_data.email?.toLowerCase() === user.email?.toLowerCase());
  return {db,user:verified ? user : null};
}
