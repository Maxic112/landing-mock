// Мини-игра: Поймай шарик
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElem = document.getElementById('score');

let ball = {
    x: Math.random() * 280 + 20,
    y: Math.random() * 380 + 20,
    radius: 22,
    color: '#1e90ff',
};
let score = 0;
let lastMove = Date.now();

function drawBall() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = ball.color;
    ctx.shadowColor = '#1e90ff';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.closePath();
    ctx.shadowBlur = 0;
}

drawBall();

canvas.addEventListener('click', function(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    const dist = Math.sqrt((mx - ball.x) ** 2 + (my - ball.y) ** 2);
    if (dist < ball.radius) {
        score++;
        scoreElem.textContent = score;
        moveBall();
    }
});

function moveBall() {
    ball.x = Math.random() * (canvas.width - 40) + 20;
    ball.y = Math.random() * (canvas.height - 40) + 20;
    ball.color = ['#1e90ff', '#1976d2', '#2196f3', '#1565c0'][Math.floor(Math.random() * 4)];
    drawBall();
    lastMove = Date.now();
}

// Автоматическое перемещение шарика каждые 2.5 секунды
setInterval(() => {
    if (Date.now() - lastMove > 2500) {
        moveBall();
    }
}, 500);

// Анимация появления шарика
function animateBall() {
    let scale = 0.7;
    let growing = true;
    function step() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(ball.x, ball.y);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = ball.color;
        ctx.shadowColor = '#1e90ff';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.closePath();
        ctx.restore();
        ctx.shadowBlur = 0;
        if (growing) {
            scale += 0.04;
            if (scale >= 1) growing = false;
        } else {
            scale -= 0.02;
            if (scale <= 0.7) growing = true;
        }
        requestAnimationFrame(step);
    }
    step();
}

animateBall();
