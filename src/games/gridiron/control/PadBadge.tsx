/** Says that a game can be played on a PlayStation 5 controller: a small square on its tile, and the whole story on its page. */
import "./control.css";

export function PsMark({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.985 2.596v17.548l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.181.76.814.76 1.505v5.876c2.441 1.193 4.362-.002 4.362-3.153 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502h-.003zm4.656 16.242l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.500v-2.385l.240-.085s1.201-.420 2.913-.615c1.696-.180 3.785.029 5.437.661 1.848.601 2.041 1.472 1.576 2.072s-1.622 1.036-1.622 1.036l-8.544 3.107v-2.297l.020-.024zM1.808 18.600c-1.9-.545-2.214-1.668-1.352-2.321.801-.585 2.159-1.051 2.159-1.051l5.616-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.120L8.247 17v2.074c-.120.03-.256.044-.390.073-1.938.33-3.995.196-6.037-.479z" /></svg>;
}
export const PadSquare = () => <span className="pb-square" role="img" aria-label="Works with a PlayStation 5 controller" title="Works with a PlayStation 5 controller"><PsMark size={18} /></span>;
export function PadCard() {
  return (
    <div className="pb-card">
      <PsMark size={34} />
      <p><strong>Play it on a PS5 controller</strong><span>Every player is yours to control, with the button layout football players already know. Connect a DualSense by cable or Bluetooth and press any button. Other controllers work in the menus, and coaching needs no controller at all.</span></p>
    </div>
  );
}
