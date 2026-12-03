import type { ShopProduct, MerchantListing } from "../manual-catalogue";
export type MerchantFeedItem = {id:string;title:string;description:string;link:string;image:string;price:string;brand?:string;mpn?:string;gtin?:string;identifierExists:boolean;availability:"in_stock";condition:"new"};
type Photo = (product:ShopProduct,origin:string)=>string|null;
export function validMerchantListing(value:unknown): value is MerchantListing;
export function merchantFeedItem(product:ShopProduct,origin:string,eligiblePhoto:Photo): MerchantFeedItem|null;
export function renderMerchantFeed(products:ShopProduct[],origin:string,eligiblePhoto:Photo): {xml:string;count:number;withheld:number};
export function merchantProductSchema(item:MerchantFeedItem): Record<string,unknown>;
