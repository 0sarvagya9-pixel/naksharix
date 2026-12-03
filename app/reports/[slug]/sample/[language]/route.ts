import {publicSampleResponse} from "@/lib/reports/sample-response";
export const runtime="nodejs";
export const dynamic="force-static";
// Generate the per-language sample on first request and cache by its path.
export function generateStaticParams(){return [];}
export async function GET(_request:Request,{params}:{params:Promise<{slug:string;language:string}>}){
  const {slug,language}=await params;
  if(language!=="hi"&&language!=="hinglish")return new Response("Sample language not found",{status:404});
  return publicSampleResponse(slug,language);
}
