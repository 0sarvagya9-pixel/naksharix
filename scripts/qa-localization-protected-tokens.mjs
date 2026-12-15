import {test} from 'node:test';
import assert from 'node:assert/strict';
import {protectedTokensMatch as match} from './localization-protected-tokens.mjs';
const f=(source,text,id='test')=>match({id,source},text);
const exact='Choose a plain-text (.txt) file up to 1,500 bytes.';
const cases=[
 ['PDF plural', 'Three separate PDFs','तीन अलग PDF',true],
 ['OTP plural','Never include OTPs','OTP मत भेजें',true],
 ['native suffix','PDFs generated','உருவாக்கப்பட்ட PDFகள்',true],
 ['both plurals','PDFs and OTPs','PDF और OTP',true],
 ['missing acronym','PDFs and OTPs','PDF',false],
 ['duplicate acronym','PDFs','PDF PDF',false],
 ['wrong acronym','PDFs','OTP',false],
 ['unchanged plural','PDFs','PDFs',true],
 ['plural substring','PDFs','PDFstuff',false],
 ['number preserved','PDFs 12','PDF 12',true],
 ['number altered','PDFs 12','PDF 13',false],
 ['URL preserved','PDFs https://example.org/PDFs','PDF https://example.org/PDFs',true],
 ['URL altered','PDFs https://example.org/PDFs','PDF https://example.org/PDF',false],
 ['email altered','PDFs pdfs@example.org','PDF pdf@example.org',false],
 ['placeholder altered','PDFs {{PDFs}}','PDF {{PDF}}',false],
 ['placeholder preserved','PDFs {file}','PDF {file}',true],
 ['brand changed','PDFs Razorpay','PDF',false],
 ['singular still strict','OTP','OTPs',false],
 ['grouped exact',''+exact,'अधिकतम 1,500 बाइट','true','ai.widget.invalidFile'],
 ['ungrouped exact',exact,'अधिकतम 1500 बाइट',true,'ai.widget.invalidFile'],
 ['wrong limit',exact,'अधिकतम 1501 बाइट',false,'ai.widget.invalidFile'],
 ['extra number',exact,'1500 1',false,'ai.widget.invalidFile'],
 ['wrong field',exact,'1500',false,'other'],
 ['changed source','Choose a file up to 1,500 bytes.','1500',false,'ai.widget.invalidFile'],
 ['ordinary number strict','Fee 1,500','1500',false],
 ['normal protected token','Send OTP to support@example.org','OTP support@example.org',true],
 ['URL plural not a standalone acronym','https://example.org/PDFs','https://example.org/PDF',false],
];
for(const [name,s,t,expected,id] of cases)test(name,()=>assert.equal(f(s,t,id),expected===true||expected==='true'));
