import {expect,test} from "@playwright/test";

const gridId="compact-shop-grid";
test("compact catalogue has real responsive density and no clipped width",async({page})=>{
 await page.goto("/shop",{waitUntil:"domcontentloaded"});
 const grid=page.getByTestId(gridId);
 await expect(grid).toBeVisible();
 await expect(grid.locator("article")).toHaveCount(24);
 for(const [width,columns] of [[390,2],[768,3],[1200,4],[1440,5],[1720,6]]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length)).toBe(columns);
  const actual=await grid.evaluate(el=>({page:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,card:el.firstElementChild?.getBoundingClientRect().height??999}));
  expect(actual.page).toBeLessThanOrEqual(actual.viewport+2);
  if(width===1720)expect(actual.card).toBeLessThanOrEqual(380);
 }
 await page.screenshot({path:test.info().outputPath("shop-compact-desktop.png"),fullPage:false});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:test.info().outputPath("shop-compact-mobile.png"),fullPage:false});
});

test("both direct inventory and existing products have live pricing, galleries and working cart controls",async({page})=>{
 await page.goto("/shop",{waitUntil:"domcontentloaded"});
 await expect(page.locator("[data-shop-ready]")).toHaveAttribute("data-shop-ready","true",{timeout:20000});
 const search=page.getByPlaceholder("Search products...");
 await expect(search).toBeEnabled();
 const counts=page.getByTestId("filtered-availability");
 await expect(counts).toContainText(/112\s+products\s*·\s*112\s+Orderable/i);
 await search.fill("Rose Quartz Bracelet");
 await expect(counts).toContainText(/·\s*1\s+Orderable/);
 await expect(search).toHaveValue("Rose Quartz Bracelet");
 const bracelet=page.getByTestId(gridId).locator('article[data-product-id="nx-exp-rose-quartz-bracelet"]');
 await expect(bracelet).toBeVisible();
 await expect(bracelet.locator("[data-unit-price]")).toHaveAttribute("data-unit-price","63000");
 await expect(bracelet.getByText(/AI reference/)).toHaveCount(0);
 await expect(bracelet.getByRole("button",{name:"Add to cart",exact:true})).toBeEnabled();
 await bracelet.getByRole("heading",{name:"Rose Quartz Bracelet",exact:true}).getByRole("link").click();
 await expect(page).toHaveURL(/\/shop\/nx-rose-quartz-bracelet$/);
 await expect(page.getByText("Purchase unavailable",{exact:true})).toHaveCount(0);
 await expect(page.getByRole("button",{name:/Show product image /})).toHaveCount(5);
 await expect(page.getByText("Product illustration",{exact:true})).toBeVisible();
 await expect(page.locator("[data-unit-price]")).toHaveAttribute("data-unit-price","63000");
 await expect(page.locator("[data-unit-price]")).toContainText("₹630");
 await expect(page.getByText(/AI-generated reference|AI reference/)).toHaveCount(0);
 await page.getByRole("button",{name:"Show product image 2",exact:true}).click();
 await expect(page.getByRole("button",{name:"Show product image 2",exact:true})).toHaveAttribute("aria-pressed","true");
 await expect(page.getByRole("button",{name:"Order Now",exact:true})).toBeEnabled();
 await page.getByRole("button",{name:"Add to cart",exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("naksharix-product-cart-v1")||"[]").find((p:{productId:string})=>p.productId==="nx-exp-rose-quartz-bracelet")?.quantity)).toBe(1);
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/(?:^|,\s*)index(?:,|$)/);
 await expect(page.locator("#shop-product-nx-rose-quartz-bracelet")).toHaveCount(0);
 await page.goto("/shop/5-mukhi-rudraksha",{waitUntil:"domcontentloaded"});
 const zoom=page.getByRole("button",{name:"Enlarge product image"});
 await zoom.click();
 await expect(page.getByRole("dialog",{name:"Product image enlargement"})).toBeVisible();
 await page.getByRole("dialog",{name:"Product image enlargement"}).getByRole("button",{name:"Close",exact:true}).click();
 await expect(page.getByRole("dialog",{name:"Product image enlargement"})).toBeHidden();
 await page.getByLabel("Quantity",{exact:true}).selectOption("3");
 await page.getByRole("button",{name:"Add to cart",exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("naksharix-product-cart-v1")||"[]").find((p:{productId:string})=>p.productId==="5-mukhi-rudraksha")?.quantity)).toBe(3);
 await page.goto("/cart",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("link",{name:"5 Mukhi Rudraksha",exact:true})).toBeVisible();
 await expect(page.getByRole("link",{name:"Rose Quartz Bracelet",exact:true})).toBeVisible();
 await expect(page.getByRole("link",{name:"Sign in and continue"})).toBeVisible();
});

for(const row of [{locale:"hi",title:"Naksharix आध्यात्मिक कैटलॉग",search:"उत्पाद खोजें...",unavailable:"खरीदारी उपलब्ध नहीं है",add:"कार्ट में जोड़ें",image:"उत्पाद की तस्वीर दिखाएँ 2",concept:"उत्पाद का चित्रण",name:"५ मुखी रुद्राक्ष",detail:"उत्पाद विवरण और विनिर्देश",share:"यह उत्पाद साझा करें"},{locale:"hinglish",title:"Naksharix Spiritual Catalogue",search:"Search products...",unavailable:"Purchase available nahi hai",add:"Cart mein add karein",image:"Product image dikhayein 2",concept:"Product ka illustration",name:"5 Mukhi Rudraksha",detail:"Product description aur specifications",share:"Yeh product share karein"}]) {
 test(`storefront and both detail states respect ${row.locale} for direct sales`,async({page,baseURL})=>{
   if(!baseURL)throw Error("Missing browser test base URL");
   await page.context().addCookies([{name:"naksharix-language",value:row.locale,url:baseURL}]);
   await page.goto("/shop",{waitUntil:"domcontentloaded"});
   await expect(page.getByTestId("shop-context-header").getByRole("heading",{name:row.title,exact:true})).toBeVisible();
   await expect(page.getByPlaceholder(row.search)).toBeEnabled();
   await page.goto("/shop/nx-rose-quartz-bracelet",{waitUntil:"domcontentloaded"});
   await expect(page.getByText(row.unavailable,{exact:true})).toHaveCount(0);
   await expect(page.locator('[data-unit-price="63000"]')).toContainText("₹630");
   await expect(page.getByRole("button",{name:row.add,exact:true})).toBeEnabled();
   await expect(page.getByRole("button",{name:row.image,exact:true})).toBeVisible();
   await expect(page.getByText(row.concept,{exact:false})).toBeVisible();
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/(?:^|,\s*)index(?:,|$)/);
   await expect(page.locator("#shop-product-nx-rose-quartz-bracelet")).toHaveCount(0);
   await expect(page.getByRole("heading",{name:row.share,exact:true})).toBeVisible();
   await page.goto("/shop/5-mukhi-rudraksha",{waitUntil:"domcontentloaded"});
   await expect(page.getByRole("heading",{name:row.name,exact:true,level:1})).toBeVisible();
   await expect(page.getByRole("heading",{name:row.detail,exact:true})).toBeVisible();
 });
}
