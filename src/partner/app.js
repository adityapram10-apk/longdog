// One stop's own site: its rules on the page, and a small check against them.
import { STOP } from "./stop.js";
import { PET_DESK } from "./desk.js";

export class App {
  static page = PET_DESK;

  static start() {
    const list = document.getElementById("rules");
    for (const rule of STOP.rules) {
      const item = document.createElement("li");
      item.textContent = rule.says;
      list.append(item);
    }
    document.getElementById("check").addEventListener("submit", (event) => {
      event.preventDefault();
      const result = PET_DESK.checkDog(App.readForm());
      const answer = document.getElementById("answer");
      answer.textContent = result.ok ? "Yes, welcome." : `Not yet. ${result.reasons.join(" ")}`;
      answer.className = result.ok ? "yes" : "no";
    });
  }

  static readForm() {
    const args = {};
    for (const field of PET_DESK.fields()) {
      const input = document.getElementById(field);
      if (!input) continue;
      if (input.type === "checkbox") args[field] = input.checked;
      else if (input.value) args[field] = input.type === "number" ? Number(input.value) : input.value;
    }
    return args;
  }
}

App.start();
