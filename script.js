/* ==========================================
   NARRATIVE QUEST - GAME ENGINE & AUDIO
   ========================================== */

// ========== AUDIO SYSTEM (Web Audio API) ==========
const AudioSystem = (() => {
    let audioCtx = null;
    let bgMusicGain = null;
    let isMuted = false;
    let bgMusicInterval = null;

    // Initialize audio context
    function init() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            bgMusicGain = audioCtx.createGain();
            bgMusicGain.gain.value = 0.15;
            bgMusicGain.connect(audioCtx.destination);
        }
    }

    // Play a tone with specific frequency, duration, and type
    function playTone(frequency, duration, type = 'sine', volume = 0.3, gainNode = null) {
        init();
        if (isMuted) return;
        
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);
        
        gain.gain.setValueAtTime(volume, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        
        oscillator.connect(gain);
        gain.connect(gainNode || audioCtx.destination);
        
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + duration);
    }

    // Sound Effects
    function playClick() {
        playTone(800, 0.1, 'sine', 0.2);
    }

    function playHover() {
        playTone(600, 0.05, 'sine', 0.1);
    }

    function playCorrect() {
        playTone(523.25, 0.15, 'sine', 0.3); // C5
        setTimeout(() => playTone(659.25, 0.15, 'sine', 0.3), 100); // E5
        setTimeout(() => playTone(783.99, 0.3, 'sine', 0.3), 200); // G5
    }

    function playWrong() {
        playTone(200, 0.3, 'sawtooth', 0.2);
        setTimeout(() => playTone(180, 0.3, 'sawtooth', 0.2), 100);
    }

    function playVictory() {
        const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
        notes.forEach((note, i) => {
            setTimeout(() => playTone(note, 0.4, 'sine', 0.3), i * 150);
        });
    }

    function playDrag() {
        playTone(400, 0.08, 'triangle', 0.15);
    }

    function playDrop() {
        playTone(500, 0.15, 'triangle', 0.2);
    }

    // Background Music (Simple Melody Loop)
    function startBGMusic() {
        if (isMuted || bgMusicInterval) return;
        init();
        
        const melody = [
            [261.63, 0.5], [293.66, 0.5], [329.63, 0.5], [349.23, 0.5],
            [329.63, 0.5], [293.66, 0.5], [261.63, 0.5], [220.00, 0.5]
        ];
        
        let noteIndex = 0;
        function playNextNote() {
            if (isMuted) return;
            const [freq, dur] = melody[noteIndex % melody.length];
            playTone(freq, dur, 'sine', 0.08, bgMusicGain);
            noteIndex++;
            bgMusicInterval = setTimeout(playNextNote, dur * 1000 * 0.8);
        }
        playNextNote();
    }

    function stopBGMusic() {
        if (bgMusicInterval) {
            clearTimeout(bgMusicInterval);
            bgMusicInterval = null;
        }
    }

    function toggleMute() {
        isMuted = !isMuted;
        if (isMuted) {
            stopBGMusic();
        } else {
            startBGMusic();
        }
        return isMuted;
    }

    return {
        init,
        playClick,
        playHover,
        playCorrect,
        playWrong,
        playVictory,
        playDrag,
        playDrop,
        startBGMusic,
        stopBGMusic,
        toggleMute,
        get isMuted() { return isMuted; }
    };
})();

// ========== PARTICLE SYSTEM ==========
const ParticleSystem = (() => {
    const canvas = document.getElementById('particle-canvas');
    const ctx = canvas.getContext('2d');
    let particles = [];
    let animationId = null;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    function createParticles(count = 50) {
        particles = [];
        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * 3 + 1,
                speedX: (Math.random() - 0.5) * 0.5,
                speedY: (Math.random() - 0.5) * 0.5,
                opacity: Math.random() * 0.5 + 0.2,
                color: ['#74b9ff', '#a29bfe', '#00cec9', '#fab1a0'][Math.floor(Math.random() * 4)]
            });
        }
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(p => {
            p.x += p.speedX;
            p.y += p.speedY;
            
            if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
            if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.opacity;
            ctx.fill();
            
            // Connect nearby particles
            particles.forEach(p2 => {
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 100) {
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.strokeStyle = p.color;
                    ctx.globalAlpha = (1 - distance / 100) * 0.1;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            });
        });
        
        ctx.globalAlpha = 1;
        animationId = requestAnimationFrame(animate);
    }

    function init() {
        resize();
        createParticles();
        animate();
        window.addEventListener('resize', resize);
    }

    return { init };
})();

// ========== CURSOR TRAIL ==========
const CursorTrail = (() => {
    const trail = document.getElementById('cursor-trail');
    let dots = [];
    const maxDots = 10;

    function init() {
        document.addEventListener('mousemove', (e) => {
            if (window.innerWidth < 768) return; // Disable on mobile
            
            const dot = document.createElement('div');
            dot.className = 'trail-dot';
            dot.style.left = `${e.clientX}px`;
            dot.style.top = `${e.clientY}px`;
            trail.appendChild(dot);
            dots.push(dot);
            
            if (dots.length > maxDots) {
                const removed = dots.shift();
                removed.remove();
            }
            
            setTimeout(() => dot.remove(), 500);
        });
    }

    return { init };
})();

// ========== CONFETTI SYSTEM ==========
const ConfettiSystem = (() => {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    let confetti = [];
    let animationId = null;
    let isActive = false;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    function launch(duration = 3000) {
        resize();
        confetti = [];
        
        const colors = ['#74b9ff', '#a29bfe', '#00cec9', '#fab1a0', '#fdcb6e', '#ff7675', '#00b894'];
        
        for (let i = 0; i < 150; i++) {
            confetti.push({
                x: Math.random() * canvas.width,
                y: -20,
                size: Math.random() * 10 + 5,
                color: colors[Math.floor(Math.random() * colors.length)],
                speedY: Math.random() * 3 + 2,
                speedX: (Math.random() - 0.5) * 4,
                rotation: Math.random() * 360,
                rotationSpeed: (Math.random() - 0.5) * 10,
                shape: Math.random() > 0.5 ? 'rect' : 'circle'
            });
        }
        
        isActive = true;
        animate();
        
        setTimeout(() => {
            isActive = false;
        }, duration);
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (isActive || confetti.length > 0) {
            confetti.forEach((c, i) => {
                c.y += c.speedY;
                c.x += c.speedX;
                c.rotation += c.rotationSpeed;
                
                ctx.save();
                ctx.translate(c.x, c.y);
                ctx.rotate(c.rotation * Math.PI / 180);
                ctx.fillStyle = c.color;
                ctx.globalAlpha = c.y < canvas.height ? 1 : 0;
                
                if (c.shape === 'rect') {
                    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
                } else {
                    ctx.beginPath();
                    ctx.arc(0, 0, c.size / 2, 0, Math.PI * 2);
                    ctx.fill();
                }
                
                ctx.restore();
            });
            
            confetti = confetti.filter(c => c.y < canvas.height + 20);
            animationId = requestAnimationFrame(animate);
        }
    }

    return { launch };
})();

// ========== GAME DATA ==========
const QuizData = {
    easy: [
        {
            question: "Yesterday, she _____ to the market.",
            options: ["go", "went", "goes", "going"],
            correct: 1,
            explanation: "In past tense narrative, 'go' becomes 'went'."
        },
        {
            question: "The prince _____ the glass slipper.",
            options: ["find", "finds", "found", "finding"],
            correct: 2,
            explanation: "The past tense of 'find' is 'found'."
        },
        {
            question: "Once upon a time, there _____ a kind girl.",
            options: ["is", "was", "were", "be"],
            correct: 1,
            explanation: "For singular subject in past tense, we use 'was'."
        },
        {
            question: "The wicked witch _____ her spell.",
            options: ["cast", "casted", "casting", "casts"],
            correct: 0,
            explanation: "'Cast' is an irregular verb; past tense remains 'cast'."
        },
        {
            question: "They _____ happily ever after.",
            options: ["live", "lived", "lives", "living"],
            correct: 1,
            explanation: "Past tense of 'live' is 'lived'."
        },
        {
            question: "The wolf _____ at the door.",
            options: ["knock", "knocked", "knocking", "knocks"],
            correct: 1,
            explanation: "Past tense of 'knock' is 'knocked'."
        },
        {
            question: "She _____ a beautiful dress.",
            options: ["wear", "wore", "wears", "wearing"],
            correct: 1,
            explanation: "Past tense of 'wear' is 'wore'."
        },
        {
            question: "The king _____ the kingdom for many years.",
            options: ["rule", "ruled", "rules", "ruling"],
            correct: 1,
            explanation: "Regular past tense: add -ed → 'ruled'."
        },
        {
            question: "He _____ into the forest alone.",
            options: ["walk", "walks", "walked", "walking"],
            correct: 2,
            explanation: "Past tense of 'walk' is 'walked'."
        },
        {
            question: "The dragon _____ fire.",
            options: ["breathe", "breathes", "breathed", "breathing"],
            correct: 2,
            explanation: "Past tense of 'breathe' is 'breathed'."
        }
    ],
    medium: [
        {
            question: "The fairy godmother _____ Cinderella's rags into a gown.",
            options: ["transformed", "transforms", "transforming", "transform"],
            correct: 0,
            explanation: "Past tense narrative requires 'transformed'."
        },
        {
            question: "Little Red Riding Hood _____ through the woods.",
            options: ["wander", "wandered", "wanders", "wandering"],
            correct: 1,
            explanation: "Past tense of 'wander' is 'wandered'."
        },
        {
            question: "The giant _____ awake when Jack climbed the beanstalk.",
            options: ["wake", "woke", "waked", "woken"],
            correct: 1,
            explanation: "Irregular verb: wake → woke."
        },
        {
            question: "Snow White _____ seven dwarfs in the cottage.",
            options: ["meet", "meets", "met", "meeting"],
            correct: 2,
            explanation: "Irregular verb: meet → met."
        },
        {
            question: "The knight _____ his sword bravely.",
            options: ["wield", "wields", "wielded", "wielding"],
            correct: 2,
            explanation: "Regular past tense: wield → wielded."
        },
        {
            question: "The princess _____ the tower for many years.",
            options: ["inhabit", "inhabited", "inhabits", "inhabiting"],
            correct: 1,
            explanation: "Regular past tense: inhabit → inhabited."
        },
        {
            question: "The troll _____ under the bridge.",
            options: ["hide", "hided", "hid", "hidden"],
            correct: 2,
            explanation: "Irregular verb: hide → hid."
        },
        {
            question: "The hero _____ the villain's evil plan.",
            options: ["discover", "discovers", "discovered", "discovering"],
            correct: 2,
            explanation: "Regular past tense: discover → discovered."
        },
        {
            question: "The villagers _____ in fear as the monster approached.",
            options: ["tremble", "trembled", "trembles", "trembling"],
            correct: 1,
            explanation: "Regular past tense: tremble → trembled."
        },
        {
            question: "The queen _____ the magic mirror every day.",
            options: ["consult", "consulted", "consults", "consulting"],
            correct: 1,
            explanation: "Regular past tense: consult → consulted."
        }
    ],
    hard: [
        {
            question: "The kingdom _____ into chaos after the king's disappearance.",
            options: ["plunge", "plunges", "plunged", "plunging"],
            correct: 2,
            explanation: "Narrative past tense requires 'plunged'."
        },
        {
            question: "The sorceress _____ an ancient spell to trap the villagers.",
            options: ["chant", "chanted", "chants", "chanting"],
            correct: 1,
            explanation: "Regular past tense: chant → chanted."
        },
        {
            question: "The prophecy _____ that a hero would arise.",
            options: ["foretell", "foretold", "foretells", "foretelling"],
            correct: 1,
            explanation: "Irregular verb: foretell → foretold."
        },
        {
            question: "The rebels _____ against the tyrant's rule.",
            options: ["revolt", "revolted", "revolts", "revolting"],
            correct: 1,
            explanation: "Regular past tense: revolt → revolted."
        },
        {
            question: "The ancient artifact _____ immense power to whoever held it.",
            options: ["grant", "grants", "granted", "granting"],
            correct: 2,
            explanation: "Regular past tense: grant → granted."
        },
        {
            question: "The cursed prince _____ into a beast for his arrogance.",
            options: ["transfigure", "transfigured", "transfigures", "transfiguring"],
            correct: 1,
            explanation: "Regular past tense: transfigure → transfigured."
        },
        {
            question: "The oracle _____ the warrior's fate before the battle.",
            options: ["reveal", "revealed", "reveals", "revealing"],
            correct: 1,
            explanation: "Regular past tense: reveal → revealed."
        },
        {
            question: "The dragon's scales _____ like rubies in the sunlight.",
            options: ["glitter", "glittered", "glitters", "glittering"],
            correct: 1,
            explanation: "Regular past tense: glitter → glittered."
        },
        {
            question: "The kingdom _____ a new era of peace after the war.",
            options: ["usher", "ushered", "ushers", "ushering"],
            correct: 1,
            explanation: "Regular past tense: usher → ushered."
        },
        {
            question: "The enchanted forest _____ all who entered it.",
            options: ["bewitch", "bewitched", "bewitches", "bewitching"],
            correct: 1,
            explanation: "Regular past tense: bewitch → bewitched."
        }
    ]
};

// Puzzle Stories Data
const PuzzleStories = [
    {
        title: "👸 Cinderella",
        parts: {
            orientation: "Once upon a time, in a faraway kingdom, there lived a kind and beautiful girl named Cinderella. She lived with her wicked stepmother and two cruel stepsisters who treated her like a servant.",
            complication: "One day, the King announced a royal ball to find a bride for the Prince. Cinderella's stepmother forbade her from attending and made her clean the entire house. Heartbroken, Cinderella sat in the garden crying until her Fairy Godmother appeared.",
            resolution: "The Fairy Godmother used magic to transform Cinderella's rags into a beautiful gown and gave her glass slippers. At the ball, the Prince fell in love with her. When the clock struck midnight, Cinderella fled, leaving behind one glass slipper. The Prince searched the kingdom and found her.",
            reorientation: "Cinderella and the Prince married and lived happily ever after. Her kindness was rewarded, and she forgave her stepfamily, proving that goodness always triumphs."
        }
    },
    {
        title: "🍎 Snow White",
        parts: {
            orientation: "Long ago, there lived a beautiful princess named Snow White with skin as white as snow and lips as red as roses. Her jealous stepmother, the Evil Queen, commanded her huntsman to kill Snow White out of envy for her beauty.",
            complication: "The huntsman couldn't harm her, so Snow White fled into the forest. She found a small cottage belonging to seven friendly dwarfs who let her stay. Meanwhile, the Evil Queen discovered Snow White was still alive and disguised herself as an old hag.",
            resolution: "The Queen gave Snow White a poisoned apple, and she fell into a death-like sleep. The dwarfs placed her in a glass coffin. One day, a passing Prince saw her, kissed her gently, and broke the spell.",
            reorientation: "Snow White awoke and married the Prince. The Evil Queen was punished for her wickedness, and Snow White lived a joyful life with the dwarfs visiting often."
        }
    },
    {
        title: "🌊 Malin Kundang",
        parts: {
            orientation: "In a small coastal village in West Sumatra, lived a poor widow and her only son, Malin Kundang. They lived a simple life, and Malin dreamed of becoming wealthy to make his mother proud.",
            complication: "Malin sailed across the sea to seek fortune. Years passed, and he became incredibly rich, marrying a beautiful noblewoman. When his ship returned to his village, his mother recognized him and approached him joyfully. However, Malin was ashamed of his poor mother and denied knowing her.",
            resolution: "Heartbroken and angry, the mother prayed to God for justice. Suddenly, a terrible storm arose, and Malin's ship was destroyed. As punishment for his disrespect, Malin turned into stone.",
            reorientation: "To this day, the stone of Malin Kundang can be seen on the beach of West Sumatra, reminding people to always respect and honor their parents."
        }
    },
    {
        title: "🥒 Timun Mas",
        parts: {
            orientation: "An old couple desperately wanted a child and prayed to God. A giant appeared and gave them cucumber seeds, promising that a cucumber would contain their child. True to his word, Timun Mas (Golden Cucumber) was born.",
            complication: "Years later, the giant returned to claim Timun Mas as his promised child. Terrified, Timun Mas fled into the forest with magical items her mother had given her: cucumber seeds, needles, salt, and shrimp paste.",
            resolution: "When the giant chased her, Timun Mas threw each item behind her. The seeds became cucumber fields, needles became bamboo forests, salt became a vast sea, and shrimp paste became boiling mud. The giant was finally trapped in the mud.",
            reorientation: "Timun Mas returned home safely to her parents. They lived happily ever after, grateful for their clever daughter who had defeated the giant."
        }
    },
    {
        title: "🌶️ Bawang Merah Bawang Putih",
        parts: {
            orientation: "Once there lived a kind girl named Bawang Putih (White Onion) with her cruel stepmother and stepsister, Bawang Merah (Red Onion). Bawang Putih was treated like a servant and forced to do all the housework.",
            complication: "One day, while washing clothes in the river, Bawang Putih lost her stepmother's scarf. A kind fish helped her find it and rewarded her with a magical pumpkin. When opened, it contained precious jewels. Jealous, Bawang Merah did the same but lost her scarf on purpose.",
            resolution: "The fish gave Bawang Merah a pumpkin filled with scorpions and snakes when she opened it. Bawang Merah screamed in terror, and the stepmother finally realized their wickedness.",
            reorientation: "Bawang Putih forgave them and shared her fortune. The stepmother and Bawang Merah learned their lesson, and the family finally lived together in harmony."
        }
    },
    {
        title: "🦁 The Lion and The Mouse",
        parts: {
            orientation: "In a dense jungle, a mighty Lion was sleeping peacefully under a tree. A tiny Mouse accidentally ran across the Lion's nose, waking him up. The Lion caught the Mouse and was about to eat him.",
            complication: "The Mouse begged for mercy, promising to repay the Lion someday. The Lion laughed but let him go. Days later, the Lion was caught in a hunter's net and roared for help.",
            resolution: "Hearing the Lion's cries, the Mouse hurried to help. With his sharp teeth, he gnawed through the ropes of the net until the Lion was freed.",
            reorientation: "The Lion realized that even the smallest creature can be a great friend. They became best friends, proving that kindness is never wasted, no matter how small."
        }
    }
];

// ========== GAME STATE ==========
const GameState = {
    currentPage: 'homepage',
    currentMode: null,
    currentLevel: null,
    quiz: {
        questions: [],
        currentIndex: 0,
        score: 0,
        answers: [],
        timer: null,
        timeLeft: 15,
        isPaused: false
    },
    puzzle: {
        currentStory: null,
        shuffledParts: [],
        correctOrder: [],
        placedParts: {},
        score: 0,
        mistakes: 0,
        isPaused: false
    },
    leaderboard: JSON.parse(localStorage.getItem('narrativeQuestLeaderboard') || '[]')
};

// ========== NAVIGATION SYSTEM ==========
function navigateTo(pageId) {
    AudioSystem.playClick();
    
    const transition = document.getElementById('page-transition');
    transition.classList.add('active');
    
    setTimeout(() => {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        const target = document.getElementById(pageId);
        if (target) {
            target.classList.add('active');
            GameState.currentPage = pageId;
            
            // Scroll to top
            window.scrollTo(0, 0);
        }
        
        setTimeout(() => {
            transition.classList.remove('active');
        }, 300);
    }, 400);
    
    // Update mascot speech
    updateMascotSpeech(pageId);
}

// ========== MASCOT SYSTEM ==========
function updateMascotSpeech(pageId) {
    const mascot = document.getElementById('mascot');
    const speech = document.getElementById('mascot-speech');
    
    const messages = {
        'homepage': 'Welcome! 🌟',
        'verb-quiz-select': 'Ready for verbs? ⚡',
        'verb-quiz-game': 'You got this! 💪',
        'verb-quiz-result': 'See your results! 📊',
        'puzzle-select': 'Choose wisely! 🧩',
        'puzzle-game': 'Drag & drop! 🖱️',
        'puzzle-result': 'Great puzzle work! 🎉'
    };
    
    speech.textContent = messages[pageId] || 'Welcome! 🌟';
    mascot.classList.add('active');
    
    setTimeout(() => {
        mascot.classList.remove('active');
    }, 3000);
}

// ========== VERB QUIZ GAME ==========
function startQuiz(level) {
    AudioSystem.playClick();
    GameState.currentMode = 'quiz';
    GameState.currentLevel = level;
    
    const allQuestions = [...QuizData[level]];
    shuffleArray(allQuestions);
    GameState.quiz.questions = allQuestions.slice(0, 10);
    GameState.quiz.currentIndex = 0;
    GameState.quiz.score = 0;
    GameState.quiz.answers = [];
    GameState.quiz.timeLeft = 15;
    GameState.quiz.isPaused = false;
    
    document.getElementById('quiz-level-display').textContent = 
        `${level.charAt(0).toUpperCase() + level.slice(1)} Mode`;
    
    // Show instructions first. Game starts AFTER you close them.
    showInstructions('quiz');
}

function loadQuizQuestion() {
    const { questions, currentIndex } = GameState.quiz;
    
    if (currentIndex >= questions.length) {
        finishQuiz();
        return;
    }
    
    const question = questions[currentIndex];
    
    // Update UI
    document.getElementById('quiz-counter').textContent = `${currentIndex + 1}/${questions.length}`;
    document.getElementById('quiz-score').textContent = GameState.quiz.score;
    document.getElementById('quiz-progress').style.width = `${(currentIndex / questions.length) * 100}%`;
    
    // Question text with typing animation
    const questionEl = document.getElementById('quiz-question');
    questionEl.innerHTML = `<p class="question-text">${question.question}</p>`;
    
    // Options
    const optionsEl = document.getElementById('quiz-options');
    optionsEl.innerHTML = '';
    
    question.options.forEach((option, index) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = option;
        btn.onclick = () => selectAnswer(index);
        btn.onmouseenter = () => AudioSystem.playHover();
        optionsEl.appendChild(btn);
    });
    
    // Start timer
    startTimer();
}

function startTimer() {
    clearInterval(GameState.quiz.timer);
    GameState.quiz.timeLeft = 15;
    updateTimerUI();
    
    GameState.quiz.timer = setInterval(() => {
        if (!GameState.quiz.isPaused) {
            GameState.quiz.timeLeft--;
            updateTimerUI();
            
            if (GameState.quiz.timeLeft <= 0) {
                clearInterval(GameState.quiz.timer);
                timeUp();
            }
        }
    }, 1000);
}

function updateTimerUI() {
    const timerBar = document.getElementById('timer-bar');
    const timerText = document.getElementById('timer-text');
    
    const percentage = (GameState.quiz.timeLeft / 15) * 100;
    timerBar.style.width = `${percentage}%`;
    timerText.textContent = `${GameState.quiz.timeLeft}s`;
    
    if (GameState.quiz.timeLeft <= 5) {
        timerBar.style.background = 'linear-gradient(90deg, var(--error), var(--warning))';
    } else {
        timerBar.style.background = 'linear-gradient(90deg, var(--pastel-peach), var(--pastel-purple))';
    }
}

function timeUp() {
    const { questions, currentIndex } = GameState.quiz;
    const question = questions[currentIndex];
    
    AudioSystem.playWrong();
    
    GameState.quiz.answers.push({
        question: question.question,
        selected: -1,
        correct: question.correct,
        isCorrect: false,
        explanation: question.explanation
    });
    
    // Show correct answer
    const options = document.querySelectorAll('.option-btn');
    options[question.correct].classList.add('correct');
    options.forEach(btn => btn.disabled = true);
    
    setTimeout(() => {
        GameState.quiz.currentIndex++;
        loadQuizQuestion();
    }, 2000);
}

function selectAnswer(index) {
    const { questions, currentIndex } = GameState.quiz;
    const question = questions[currentIndex];
    const options = document.querySelectorAll('.option-btn');
    
    // Disable all options
    options.forEach(btn => btn.disabled = true);
    
    clearInterval(GameState.quiz.timer);
    
    const isCorrect = index === question.correct;
    
    if (isCorrect) {
        AudioSystem.playCorrect();
        options[index].classList.add('correct');
        
        // Time bonus
        const timeBonus = Math.floor(GameState.quiz.timeLeft / 3);
        const points = 10 + timeBonus;
        GameState.quiz.score += points;
        
        // Animate score
        animateScore();
    } else {
        AudioSystem.playWrong();
        options[index].classList.add('wrong');
        options[question.correct].classList.add('correct');
    }
    
    GameState.quiz.answers.push({
        question: question.question,
        selected: index,
        correct: question.correct,
        isCorrect: isCorrect,
        explanation: question.explanation,
        options: question.options
    });
    
    setTimeout(() => {
        GameState.quiz.currentIndex++;
        loadQuizQuestion();
    }, 1500);
}

function animateScore() {
    const scoreEl = document.getElementById('quiz-score');
    scoreEl.style.transform = 'scale(1.3)';
    scoreEl.style.color = 'var(--pastel-peach)';
    
    setTimeout(() => {
        scoreEl.style.transform = 'scale(1)';
        scoreEl.style.color = 'var(--pastel-mint)';
    }, 300);
}

function finishQuiz() {
    clearInterval(GameState.quiz.timer);
    
    const maxScore = GameState.quiz.questions.length * 15; // 10 base + 5 max time bonus
    const percentage = Math.round((GameState.quiz.score / maxScore) * 100);
    
    // Save to leaderboard
    GameState.leaderboard.push({
        mode: 'Verb Quiz',
        level: GameState.currentLevel,
        score: percentage,
        date: new Date().toLocaleDateString()
    });
    GameState.leaderboard.sort((a, b) => b.score - a.score);
    GameState.leaderboard = GameState.leaderboard.slice(0, 10);
    localStorage.setItem('narrativeQuestLeaderboard', JSON.stringify(GameState.leaderboard));
    
    // Show results
    document.getElementById('final-score').textContent = percentage;
    
    const messages = {
        perfect: '🏆 PERFECT SCORE! You are a verb master!',
        excellent: '🌟 Excellent! Almost perfect!',
        good: '👍 Good job! Keep practicing!',
        average: '💪 Nice try! You can do better!',
        low: '📚 Keep learning! Practice makes perfect!'
    };
    
    let msgKey;
    if (percentage === 100) msgKey = 'perfect';
    else if (percentage >= 80) msgKey = 'excellent';
    else if (percentage >= 60) msgKey = 'good';
    else if (percentage >= 40) msgKey = 'average';
    else msgKey = 'low';
    
    document.getElementById('result-message').textContent = messages[msgKey];
    
    // Celebration for perfect score
    if (percentage === 100) {
        AudioSystem.playVictory();
        ConfettiSystem.launch(5000);
        document.getElementById('result-animation').innerHTML = '<div class="trophy">🏆</div>';
    } else {
        document.getElementById('result-animation').innerHTML = `<div style="font-size: 4rem;">${percentage >= 60 ? '🎉' : '📖'}</div>`;
    }
    
    // Build review
    buildReview();
    
    navigateTo('verb-quiz-result');
}

function buildReview() {
    const reviewList = document.getElementById('review-list');
    reviewList.innerHTML = '';
    
    GameState.quiz.answers.forEach((answer, i) => {
        const item = document.createElement('div');
        item.className = `review-item ${answer.isCorrect ? 'correct' : 'wrong'}`;
        
        const selectedText = answer.selected >= 0 ? answer.options[answer.selected] : 'Time expired';
        const correctText = answer.options[answer.correct];
        
        item.innerHTML = `
            <p class="review-question">Q${i + 1}: ${answer.question}</p>
            <p class="review-answer">Your answer: <strong>${selectedText}</strong> ${answer.isCorrect ? '✅' : '❌'}</p>
            ${!answer.isCorrect ? `<p class="review-answer">Correct answer: <strong>${correctText}</strong></p>` : ''}
            <p class="review-explanation">💡 ${answer.explanation}</p>
        `;
        
        reviewList.appendChild(item);
    });
}

// ========== FAIRYTALE PUZZLE GAME ==========
function startPuzzle(level) {
    AudioSystem.playClick();
    GameState.currentMode = 'puzzle';
    GameState.currentLevel = level;
    
    const story = PuzzleStories[Math.floor(Math.random() * PuzzleStories.length)];
    GameState.puzzle.currentStory = story;
    GameState.puzzle.shuffledParts = [];
    GameState.puzzle.correctOrder = [];
    GameState.puzzle.placedParts = {};
    GameState.puzzle.score = 0;
    GameState.puzzle.mistakes = 0;
    GameState.puzzle.isPaused = false;
    
    document.getElementById('puzzle-title-display').textContent = story.title;
    document.getElementById('puzzle-score').textContent = '0';
    document.getElementById('puzzle-mistakes').textContent = '0';
    
    let partsToUse;
    if (level === 'easy') {
        partsToUse = ['orientation', 'complication', 'resolution'];
    } else if (level === 'medium') {
        partsToUse = ['orientation', 'complication', 'resolution', 'reorientation'];
    } else {
        partsToUse = ['orientation', 'complication', 'resolution', 'reorientation'];
    }
    
    const parts = [];
    partsToUse.forEach((part, index) => {
        parts.push({
            id: part,
            text: story.parts[part],
            correctIndex: index
        });
    });
    
    GameState.puzzle.correctOrder = partsToUse;
    GameState.puzzle.shuffledParts = [...parts];
    shuffleArray(GameState.puzzle.shuffledParts);
    
    setupDropZones(partsToUse.length);
    renderShuffledPieces();
    
    showInstructions('puzzle');
}

function setupDropZones(count) {
    const labels = ['1️⃣ Orientation', '2️⃣ Complication', '3️⃣ Resolution', '4️⃣ Re-orientation'];
    const container = document.getElementById('puzzle-order');
    
    // Clear and rebuild
    container.innerHTML = '<h4>Correct Order (Drop Here)</h4>';
    
    for (let i = 0; i < count; i++) {
        const area = document.createElement('div');
        area.className = 'target-area';
        area.id = `target-slot-${i}`;
        area.innerHTML = `
            <span class="slot-label">${labels[i]}</span>
            <div class="drop-zone" data-slot="${i}"></div>
        `;
        container.appendChild(area);
    }
    
    // Add submit button
    const submitBtn = document.createElement('button');
    submitBtn.className = 'neon-btn submit-btn';
    submitBtn.textContent = '✅ Check Answer';
    submitBtn.onclick = submitPuzzle;
    container.appendChild(submitBtn);
    
    // Setup drag and drop
    setupDragAndDrop();
}

function renderShuffledPieces() {
    const container = document.getElementById('shuffled-pieces');
    container.innerHTML = '';
    
    GameState.puzzle.shuffledParts.forEach(part => {
        const piece = document.createElement('div');
        piece.className = 'piece';
        piece.draggable = true;
        piece.dataset.partId = part.id;
        piece.innerHTML = `
            <span class="piece-label">${part.id.replace('-', ' ').toUpperCase()}</span>
            <span class="piece-text">${part.text.substring(0, 100)}...</span>
        `;
        
        piece.addEventListener('dragstart', handleDragStart);
        piece.addEventListener('dragend', handleDragEnd);
        
        // Touch support
        piece.addEventListener('touchstart', handleTouchStart, { passive: false });
        piece.addEventListener('touchmove', handleTouchMove, { passive: false });
        piece.addEventListener('touchend', handleTouchEnd);
        
        container.appendChild(piece);
    });
}

let draggedElement = null;
let touchOffsetX = 0;
let touchOffsetY = 0;
let clonedElement = null;

function handleDragStart(e) {
    AudioSystem.playDrag();
    draggedElement = this;
    this.classList.add('dragging');
    e.dataTransfer.setData('text/plain', this.dataset.partId);
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
}

function setupDragAndDrop() {
    document.querySelectorAll('.drop-zone').forEach(zone => {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            zone.classList.add('highlight');
        });
        
        zone.addEventListener('dragleave', () => {
            zone.classList.remove('highlight');
        });
        
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('highlight');
            
            const partId = e.dataTransfer.getData('text/plain');
            dropPiece(zone, partId);
        });
    });
}

// Touch support for mobile
function handleTouchStart(e) {
    e.preventDefault();
    draggedElement = this;
    const touch = e.touches[0];
    const rect = this.getBoundingClientRect();
    touchOffsetX = touch.clientX - rect.left;
    touchOffsetY = touch.clientY - rect.top;
    
    clonedElement = this.cloneNode(true);
    clonedElement.style.position = 'fixed';
    clonedElement.style.zIndex = '10000';
    clonedElement.style.pointerEvents = 'none';
    clonedElement.style.width = `${rect.width}px`;
    clonedElement.style.opacity = '0.8';
    document.body.appendChild(clonedElement);
    
    moveCloned(touch.clientX, touch.clientY);
}

function handleTouchMove(e) {
    e.preventDefault();
    if (!clonedElement) return;
    const touch = e.touches[0];
    moveCloned(touch.clientX, touch.clientY);
    
    // Highlight drop zones
    document.querySelectorAll('.drop-zone').forEach(zone => {
        const rect = zone.getBoundingClientRect();
        if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
            touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
            zone.classList.add('highlight');
        } else {
            zone.classList.remove('highlight');
        }
    });
}

function handleTouchEnd(e) {
    if (!clonedElement || !draggedElement) return;
    
    const touch = e.changedTouches[0];
    let dropped = false;
    
    document.querySelectorAll('.drop-zone').forEach(zone => {
        const rect = zone.getBoundingClientRect();
        if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
            touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
            zone.classList.remove('highlight');
            dropPiece(zone, draggedElement.dataset.partId);
            dropped = true;
        }
    });
    
    clonedElement.remove();
    clonedElement = null;
    draggedElement = null;
    
    if (!dropped) {
        AudioSystem.playDrop();
    }
}

function moveCloned(x, y) {
    clonedElement.style.left = `${x - touchOffsetX}px`;
    clonedElement.style.top = `${y - touchOffsetY}px`;
}

function dropPiece(zone, partId) {
    AudioSystem.playDrop();
    
    // If zone already has a piece, return it to source
    const existingPiece = zone.querySelector('.piece');
    if (existingPiece) {
        const sourceContainer = document.getElementById('shuffled-pieces');
        sourceContainer.appendChild(existingPiece);
        delete GameState.puzzle.placedParts[zone.dataset.slot];
    }
    
    // Find the piece in source
    const piece = document.querySelector(`.piece[data-part-id="${partId}"]`);
    if (piece) {
        zone.appendChild(piece);
        zone.classList.add('filled');
        GameState.puzzle.placedParts[zone.dataset.slot] = partId;
    }
}

function submitPuzzle() {
    const correctOrder = GameState.puzzle.correctOrder;
    let correct = 0;
    const total = correctOrder.length;
    
    for (let i = 0; i < total; i++) {
        const placedId = GameState.puzzle.placedParts[i];
        if (placedId === correctOrder[i]) {
            correct++;
        } else {
            GameState.puzzle.mistakes++;
        }
    }
    
    const score = Math.round((correct / total) * 100);
    GameState.puzzle.score = score;
    
    // Update UI
    document.getElementById('puzzle-mistakes').textContent = GameState.puzzle.mistakes;
    
    // Show results
    document.getElementById('puzzle-final-score').textContent = score;
    
    const messages = {
        perfect: '🏆 PERFECT! You mastered the story!',
        good: '🌟 Great job! Almost perfect!',
        okay: '👍 Good effort! Try again!',
        low: '📖 Keep practicing!'
    };
    
    let msgKey;
    if (score === 100) msgKey = 'perfect';
    else if (score >= 75) msgKey = 'good';
    else if (score >= 50) msgKey = 'okay';
    else msgKey = 'low';
    
    document.getElementById('puzzle-result-message').textContent = messages[msgKey];
    
    if (score === 100) {
        AudioSystem.playVictory();
        ConfettiSystem.launch(4000);
        document.getElementById('puzzle-result-animation').innerHTML = '<div class="trophy">🏆</div>';
    } else {
        document.getElementById('puzzle-result-animation').innerHTML = `<div style="font-size: 4rem;">${score >= 50 ? '🎉' : '🧩'}</div>`;
    }
    
    // Save to leaderboard
    GameState.leaderboard.push({
        mode: 'Fairytale Puzzle',
        level: GameState.currentLevel,
        score: score,
        date: new Date().toLocaleDateString()
    });
    GameState.leaderboard.sort((a, b) => b.score - a.score);
    GameState.leaderboard = GameState.leaderboard.slice(0, 10);
    localStorage.setItem('narrativeQuestLeaderboard', JSON.stringify(GameState.leaderboard));
    
    navigateTo('puzzle-result');
}

// ========== GAME CONTROLS ==========
function pauseGame() {
    AudioSystem.playClick();
    
    if (GameState.currentMode === 'quiz') {
        GameState.quiz.isPaused = true;
    } else {
        GameState.puzzle.isPaused = true;
    }
    
    document.getElementById('pause-modal').classList.add('active');
}

function resumeGame() {
    AudioSystem.playClick();
    
    if (GameState.currentMode === 'quiz') {
        GameState.quiz.isPaused = false;
    } else {
        GameState.puzzle.isPaused = false;
    }
    
    document.getElementById('pause-modal').classList.remove('active');
}

function restartGame() {
    AudioSystem.playClick();
    
    if (GameState.currentMode === 'quiz') {
        navigateTo('verb-quiz-select');
    } else {
        navigateTo('puzzle-select');
    }
    
    document.getElementById('pause-modal').classList.remove('active');
}

function exitGame() {
    AudioSystem.playClick();
    clearInterval(GameState.quiz.timer);
    navigateTo(GameState.currentMode === 'quiz' ? 'verb-quiz-select' : 'puzzle-select');
}

// ========== INSTRUCTIONS ==========
function showInstructions(type) {
    const modal = document.getElementById('instructions-modal');
    const title = document.getElementById('instructions-title');
    const content = document.getElementById('instructions-content');
    
    if (type === 'quiz') {
        title.textContent = '📖 How to Play: Verb Quiz';
        content.innerHTML = `
            <ul>
                <li>Read each question carefully about narrative text verbs.</li>
                <li>Click the correct answer from 4 options.</li>
                <li>You have <strong>15 seconds</strong> per question.</li>
                <li>Faster answers earn bonus points!</li>
                <li>Try to get a perfect score for special rewards! 🏆</li>
            </ul>
            <p><strong>Tips:</strong></p>
            <ul>
                <li>Remember past tense verb forms.</li>
                <li>Context clues help identify the right answer.</li>
                <li>Practice makes perfect! 💪</li>
            </ul>
        `;
    } else {
        title.textContent = '📖 How to Play: Fairytale Puzzle';
        content.innerHTML = `
            <ul>
                <li>Drag story parts from the top to the correct order below.</li>
                <li>Order: <strong>Orientation → Complication → Resolution → Re-orientation</strong></li>
                <li>Each part has a label showing which section it is.</li>
                <li>Click "Check Answer" when you're done.</li>
                <li>Fewer mistakes = higher score! 🌟</li>
            </ul>
            <p><strong>Tips:</strong></p>
            <ul>
                <li>Read each part carefully.</li>
                <li>Look for story structure clues.</li>
                <li>You can drag pieces back to rearrange! 🔄</li>
            </ul>
        `;
    }
    
    modal.classList.add('active');
}

function closeInstructions() {
    AudioSystem.playClick();
    document.getElementById('instructions-modal').classList.remove('active');
    
    // Navigate to the actual game screen after instructions are closed
    if (GameState.currentMode === 'quiz') {
        loadQuizQuestion();
        navigateTo('verb-quiz-game');
    } else if (GameState.currentMode === 'puzzle') {
        navigateTo('puzzle-game');
    }
}

// ========== UTILITIES ==========
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function updateLeaderboard() {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    
    list.innerHTML = '';
    
    if (GameState.leaderboard.length === 0) {
        list.innerHTML = '<p style="text-align: center; opacity: 0.6;">No scores yet. Play a game! 🎮</p>';
        return;
    }
    
    GameState.leaderboard.forEach((entry, i) => {
        const item = document.createElement('div');
        item.className = 'leaderboard-item';
        
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        
        item.innerHTML = `
            <span class="rank">${medal}</span>
            <span class="name">${entry.mode} (${entry.level})</span>
            <span class="score">${entry.score}%</span>
        `;
        
        list.appendChild(item);
    });
}

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    // Loading screen
    setTimeout(() => {
        document.getElementById('loading-screen').classList.add('hidden');
        
        // Initialize systems
        AudioSystem.init();
        AudioSystem.startBGMusic();
        ParticleSystem.init();
        CursorTrail.init();
        updateLeaderboard();
        
        // Add hover sounds to all buttons
        document.querySelectorAll('button, .mode-card, .level-btn').forEach(el => {
            el.addEventListener('mouseenter', () => AudioSystem.playHover());
        });
        
        // Mascot click
        document.getElementById('mascot').addEventListener('click', () => {
            AudioSystem.playClick();
            const mascot = document.getElementById('mascot');
            mascot.classList.add('active');
            setTimeout(() => mascot.classList.remove('active'), 3000);
        });
        
        // Audio toggle
        document.getElementById('audio-toggle').addEventListener('click', () => {
            const isMuted = AudioSystem.toggleMute();
            document.getElementById('audio-toggle').textContent = isMuted ? '🔇' : '🔊';
        });
        
    }, 2500);
});