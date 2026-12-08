import {pdfDefinitions,mountPdfTool} from './document-pdf.js';
import {imageDefinitions,mountImageTool} from './document-image.js';
import {mountPdfReview} from './pdf-review.js';

const reviewDefinition={
  id:'doc-review',
  title:'Xem trước & chỉnh sửa PDF',
  description:'Xem từng trang, chèn, xóa, xoay, nhân bản, sắp xếp và kiểm tra PDF trước khi xuất.',
  category:'pdf',
  icon:'edit',
  tags:['PDF','preview','review','xem trước','sắp xếp','xóa trang','chèn trang'],
  accept:['pdf']
};
export const toolDefinitions=[reviewDefinition,...pdfDefinitions,...imageDefinitions];
export async function mountTool(id,host,context,initialFiles=[]){
  if(id==='doc-review')return mountPdfReview(host,context,initialFiles);
  if(id.startsWith('doc-'))return mountPdfTool(id,host,context,initialFiles);
  if(id.startsWith('img-'))return mountImageTool(id,host,context,initialFiles);
  return null;
}
