import { Storyboard } from "@/components/storyboard";

export const metadata = { title: "Bakery storyboard example | Scribebunny" };

export default function SamplePage() {
  return (
    <Storyboard
      concepts={[
        {
          title: "A croissant on the way",
          style: "2D animation",
          hook: "What if your breakfast was waiting for you?",
          story: [
            "A commuter sees the morning rush and checks her phone.",
            "She picks a croissant and orders ahead.",
            "The baker packs it for pickup.",
            "She collects her bag and cycles on.",
          ],
          visuals:
            "Warm bakery colors, with one commuter from order to pickup.",
          whyItFits:
            "People can see exactly how pickup fits into a busy morning.",
        },
        {
          title: "Before the doors open",
          style: "Whiteboard",
          hook: "Your first bite started while the street was still asleep.",
          story: [
            "A clock reads 4 a.m. in the quiet shop.",
            "The baker folds layers of dough.",
            "A tray rises in the oven.",
            "The first customer breaks open a warm croissant.",
          ],
          visuals: "Black ink with a golden accent on each pastry.",
          whyItFits:
            "A look behind the counter shows the work that goes into each pastry.",
        },
        {
          title: "Friday is your turn",
          style: "2D animation",
          hook: "Bringing breakfast for the whole team?",
          story: [
            "A calendar reminder pops up before a team meeting.",
            "A colleague gathers everyone’s pastry choices.",
            "The bakery packs the order into one box.",
            "The team gathers around the open box.",
          ],
          visuals: "A shared pastry box connects the counter and the office.",
          whyItFits:
            "A familiar office routine gives people a reason to place a larger order.",
        },
      ]}
    />
  );
}
