// The ready-made questions above the chat. One click sends one, as if typed.
for (const chip of document.querySelectorAll("#assistant-chips button")) {
  chip.addEventListener("click", () => {
    const box = document.querySelector("#ns-input");
    if (!box || box.disabled) return;
    box.value = chip.textContent.trim();
    box.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("#ns-send").click();
  });
}
