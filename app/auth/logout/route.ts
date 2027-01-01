import {NextRequest,NextResponse} from 'next/server';
import {supabase} from '../../../lib/supabase';
export async function POST(req:NextRequest) {
  if(req.headers.get('origin')!==req.nextUrl.origin) return new Response(null,{status:403});
  await (await supabase()).auth.signOut({scope:'local'});
  return NextResponse.redirect(new URL('/attendance',req.url),303);
}
