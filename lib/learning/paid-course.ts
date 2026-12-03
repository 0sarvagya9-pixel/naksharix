import "server-only";
import {prisma} from "@/lib/db";
import {lockPackage,hasUnrefundedPackageEntitlement} from "@/lib/digital-packages/ledger";
import {localizedStudyLesson,studyLocale,studyWorkbookChapters} from "@/lib/learning/study-editions";
import {COURSE_KEY,COURSE_VERSION,courseModules,courseProgressKey,courseQuizResult,publicCourseModule} from "@/lib/learning/paid-course-contract";
import type {Prisma} from "@prisma/client";
export async function loadPaidCourse(userId:string,orderId:string,tx:Prisma.TransactionClient=prisma){
 const order=await tx.digitalPackageOrder.findFirst({where:{id:orderId,userId,productKey:COURSE_KEY,productVersion:COURSE_VERSION},include:{payment:true}});
 return order&&await hasUnrefundedPackageEntitlement(tx,order,order.payment)?order:null;
}
export async function readPaidCourse(userId:string,orderId:string,moduleId:string|undefined){
 return prisma.$transaction(async tx=>{
  await lockPackage(tx,orderId);
  const order=await loadPaidCourse(userId,orderId,tx);
  if(!order)return null;
  const contentLocale=studyLocale(order.documentLocale);
  const keys=courseModules.map(m=>courseProgressKey(orderId,m.id));
  const records=await tx.learningProgress.findMany({where:{userId,lessonId:{in:keys},completedAt:{not:null}},select:{lessonId:true}});
  const selected=moduleId??courseModules[0].id,index=courseModules.findIndex(m=>m.id===selected);
  if(index<0)return null;
  const chapters=studyWorkbookChapters(contentLocale);
  const translated=localizedStudyLesson(contentLocale,selected);
  const lessonModule=translated ? {id:selected,objective:translated.objective,caseStudy:translated.caseStudy,questions:translated.questions.map(q=>({prompt:q.prompt,choices:q.choices}))} : publicCourseModule(selected);
  return {orderId,contentLocale,modules:courseModules.map((m,i)=>({id:m.id,title:chapters[i].title,completed:records.some(r=>r.lessonId===keys[i])})),lesson:{...lessonModule,chapter:chapters[index].body,title:chapters[index].title,exercise:chapters[index].exercise}};
 });
}
export async function assessPaidCourse(userId:string,orderId:string,moduleId:string,answers:number[]){
 const outcome=courseQuizResult(moduleId,answers);if(!outcome)return null;
 return prisma.$transaction(async tx=>{
  await lockPackage(tx,orderId);
  const order=await loadPaidCourse(userId,orderId,tx);
  if(!order)return null;
  const contentLocale=studyLocale(order.documentLocale);
  const lessonId=courseProgressKey(orderId,moduleId);
  // A later practice attempt cannot erase a previously passed formative check.
  if(outcome.passed)await tx.learningProgress.upsert({where:{userId_lessonId:{userId,lessonId}},create:{userId,lessonId,completedAt:new Date()},update:{completedAt:new Date()}});
  const translated=localizedStudyLesson(contentLocale,moduleId);
  const feedback=outcome.feedback.map((item,i)=>({...item,explanation:translated?.questions[i].explanation??item.explanation}));
  return {...outcome,feedback,orderId,moduleId};
 });
}
