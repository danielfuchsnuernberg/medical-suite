import { can, stockRefusal } from "@md/core";

// B132: why this person can't change stock, said so that it's true for them. The rules' own sentence says "Management sets
// it"; for someone who IS at Manage level that's no help: nobody sets their own profession (B94), another Manage person does.
export function stockWhy(me) {
  const why = stockRefusal(me);
  if (!why || !me || !can(me.level, "managePeople") || me.profession === "Doctor") return why;
  return me.profession
    ? `Only doctors and nurses change stock (your profession is ${String(me.profession)}). Nobody changes their own profession: another person at Manage level changes it in Settings › People and access.`
    : "Only doctors and nurses change stock, and your profession isn't set yet. Nobody sets their own: another person at Manage level sets it in Settings › People and access.";
}
