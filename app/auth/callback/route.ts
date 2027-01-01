import {NextRequest,NextResponse} from 'next/server';
import {configured,student,supabase} from '../../../lib/supabase';
export async function GET(req:NextRequest) {
  const code=req.nextUrl.searchParams.get('code');
  if(code && configured()) {
    const db=await supabase();
    const {error}=await db.auth.exchangeCodeForSession(code);
    if(!error && (await student()).user) return NextResponse.redirect(new URL('/attendance',req.url));
    await db.auth.signOut({scope:'local'});
  }
  return NextResponse.redirect(new URL('/attendance?signin=failed',req.url));
}
