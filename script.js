// 1. Get the canvas element from index.html
const canvas = document.getElementById("gameCanvas");

// 2. Get the 2D drawing context (this is what we use to draw shapes and text)
const ctx = canvas.getContext("2d");

// 3. Draw a simple placeholder screen to confirm everything is connected
ctx.fillStyle = "#ffffff";
ctx.font = "bold 40px Arial";
ctx.textAlign = "center";
ctx.fillText("Rhythm", canvas.width / 2, canvas.height / 2 - 10);

ctx.fillStyle = "#94a3b8";
ctx.font = "18px Arial";
ctx.fillText("Canvas is ready!", canvas.width / 2, canvas.height / 2 + 28);

console.log("Rhythm starter setup loaded successfully!");
