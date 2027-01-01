import {createServerClient} from '@supabase/ssr';
import {NextRequest,NextResponse} from 'next/server';

// Refresh expired cookies before the read-only attendance page renders.
export async function proxy(request:NextRequest) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let response=NextResponse.next({request});
  if(url && key) {
    const client=createServerClient(url,key,{cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll(changes){
        for(const {name,value} of changes) request.cookies.set(name,value);
        response=NextResponse.next({request});
        for(const {name,value,options} of changes) response.cookies.set(name,value,options);
      }
    }});
    await client.auth.getUser();
  }
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config={matcher:'/attendance'};
