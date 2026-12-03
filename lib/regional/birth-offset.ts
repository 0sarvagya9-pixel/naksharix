import {parseTimezoneOffsetToHours} from "@/lib/astrology/own-engine/time";

type BirthPlace={source?:string;timezone?:string;timezoneOffset?:number};
export function birthOffset(place:BirthPlace|null,date:string,time:string):string {
  if(!place)return "";
  if(place.source==="manual")return place.timezoneOffset===undefined?"":String(place.timezoneOffset);
  if(!date||!time||!place.timezone)return "";
  try{return String(parseTimezoneOffsetToHours(place.timezone,date,time));}catch{return "";}
}
