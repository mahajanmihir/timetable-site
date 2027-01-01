import {NextRequest,NextResponse} from 'next/server';
import {configured,supabase} from '../../../lib/supabase';
export async function GET(req:NextRequest) {
  const fail=()=>NextResponse.redirect(new URL('/attendance?signin=failed',req.url));
  if(!configured()) return fail();
  const {data,error}=await (await supabase()).auth.signInWithOAuth({provider:'google',options:{
    redirectTo:new URL('/auth/callback',req.url).href,queryParams:{prompt:'select_account'}
  }});
  return error ? fail() : NextResponse.redirect(data.url);
}
