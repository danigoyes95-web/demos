export function saveFile(name: string, text: string, mime: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
export function pickText(): Promise<string | null> {
  return new Promise((res) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => res(i.files?.[0] ? await i.files[0].text() : null); i.click();
  });
}
