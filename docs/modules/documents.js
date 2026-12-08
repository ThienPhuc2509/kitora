import {pdfDefinitions,mountPdfTool} from './document-pdf.js';
import {imageDefinitions,mountImageTool} from './document-image.js';
export const toolDefinitions=[...pdfDefinitions,...imageDefinitions];
export async function mountTool(id,host,context,initialFiles=[]){
  if(id.startsWith('doc-'))return mountPdfTool(id,host,context,initialFiles);
  if(id.startsWith('img-'))return mountImageTool(id,host,context,initialFiles);
  return null;
}
