export const toolDefinitions = [{
  id: 'img-remove-background',
  title: 'Xóa nền AI',
  description: 'Tách người hoặc đồ vật, chỉnh bằng cọ và tải PNG trong suốt. Bộ AI tải khi dùng lần đầu.',
  category: 'image',
  icon: 'sparkles',
  accept: ['image'],
  tags: ['ảnh', 'background', 'remove background', 'tách nền', 'xóa phông', 'PNG', 'AI'],
  mode: 'optional-ai'
}];

export async function mountTool(id, host, context, initialFiles = []) {
  if (id !== 'img-remove-background') throw new Error('Công cụ chưa được nhận diện.');
  const { mountBackgroundTool } = await import('./background-editor.js');
  return mountBackgroundTool(id, host, context, initialFiles);
}
