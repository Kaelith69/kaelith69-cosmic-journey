/* Curated portfolio gallery. Summaries and feature lists are derived from project documentation. */
(() => {
  'use strict';
  const allProjects = [
    {name:"Swarm 2.0",repo:"Swarm2.0",group:"AI & Systems",featured:true,stack:["Python","FastAPI","llama.cpp","SQLite","HNSW"],tagline:"A local first hybrid AI assistant with a four tier routing cascade.",description:"Swarm 2.0 is a privacy first hybrid assistant built to run on Raspberry Pi 5, Windows and Linux. Each message passes through length checks, keyword routing, an on device Gemma classifier and optional cloud fallback. Local RAG retrieves passages from your own documents, while SQLite keeps per user conversation memory.",features:["Four tier routing with an explainable route and reason on every response","Local Gemma 2 2B inference through llama.cpp","Document RAG using sentence transformers, HNSW and SQLite","Optional Groq, Gemini Flash and Kimi routing","Telegram and Discord adapters with polling and webhook modes","Raspberry Pi and Windows deployment scripts"],note:"Cloud providers are optional. With cloud keys unset, the AI pipeline can operate locally."},
    {name:"AnatroC",repo:"AnatroC",group:"AI & Systems",featured:true,stack:["Python","FastAPI","Groq","Telegram","Docker"],tagline:"An event driven agentic assistant with Telegram control and persistent context.",description:"AnatroC is a production oriented agentic assistant built around an event driven Python runtime. It combines Telegram control, retrieval augmented memory, web search, LLM powered file generation and a REST API. Docker deployment and a setup wizard make the system straightforward to configure and run.",features:["Telegram bot control and interactive CLI","RAG memory and web search","LLM powered file generation","FastAPI endpoints and health checks","Docker deployment with non root container execution","Admin chat verification and configurable file retention"],note:"The README warns that the API has no authentication by default. Do not expose it publicly without adding authentication middleware."},
    {name:"Emo",repo:"Emo",group:"Apps & Platforms",featured:true,stack:["Flutter","Dart","Gemini API","Shared Preferences"],tagline:"A pocket sized AI companion for putting feelings into words.",description:"Emo is a cross platform Flutter app that offers a private feeling focused chat interface. Users describe how they feel and receive warm, empathetic responses from the Gemini API. Saved responses are stored locally, and recent conversation context is included automatically.",features:["Single screen chat interface with Gemini responses","Persistent saved responses using shared_preferences","Conversation context carried into subsequent exchanges","AMOLED friendly dark visual design","Drawer for browsing and deleting saved messages"],note:"Messages and conversation context are sent directly to Google's Generative AI API. The README states there is no analytics or telemetry."},
    {name:"SideQuest",repo:"SideQuest",group:"Apps & Platforms",featured:true,stack:["JavaScript","Firebase","Firestore","MapLibre GL","Tailwind CSS"],tagline:"A hyper local task marketplace for neighbours and small paid errands.",description:"SideQuest lets neighbours post small jobs, claim nearby tasks and exchange real time rewards. A live MapLibre map surfaces open tasks, while Firestore transactions handle wallet escrow and payout. A task moves through open, in progress, pending confirmation and completed states.",features:["Live task map with realtime markers","Escrow wallet with atomic Firestore transactions","Task lifecycle enforced by Firestore security rules","One to five star ratings and user statistics","Category filters, search and user profiles","Automatic cleanup and refund of stale open tasks after 24 hours"],note:"The README describes a zero build step web app. A Firebase project and correctly deployed Firestore rules are required."},
    {name:"NutriVision",repo:"NutriVision",group:"AI & Systems",featured:true,stack:["React","TypeScript","Gemini","PWA","Tailwind CSS"],tagline:"AI powered nutrition tracking with food recognition and local first data handling.",description:"NutriVision is a nutrition tracking Progressive Web App that uses image recognition to estimate food and translate meals into nutrition data. Its metabolic engine calculates calorie and macro targets from user measurements and activity, while analytics surface trends across a 14 day window.",features:["AI food recognition through Gemini","Calorie and macronutrient target calculations","Hydration targets adjusted for activity","Persistent meal photos and meal history","Fourteen day nutrition analytics and alerts","CSV export and installable PWA experience"],note:"AI food recognition and nutrition estimates are estimates, not clinical measurements."},
    {name:"CineCommon",repo:"Glass",group:"Apps & Platforms",featured:true,stack:["Kotlin","Jetpack Compose","Room","Android"],tagline:"An offline friendly movie community with lists, reviews and trust based edits.",description:"CineCommon is an Android movie discovery and tracking application. It includes onboarding, home and discover screens, movie details, user profiles, watchlists, wishlists, reviews, badges and notifications. Local Room persistence keeps the core experience independent of a live backend.",features:["Local movie catalogue with search and alternate titles","Watchlists, wishlists and custom pinned lists","Spoiler aware reviews with upvotes","Community metadata proposals with trust based moderation","Edit approval history and rollback","Badges, notifications and accessibility preferences"],note:"The repository is named Glass, while the application is presented as CineCommon in its README."},
    {name:"Hive",repo:"Hive",group:"AI & Systems",stack:["Python","PyTorch","Transformers","Unsloth","QLoRA"],tagline:"A WhatsApp export pipeline for preparing a personal language model dataset.",description:"Hive transforms exported WhatsApp conversations into fine tuning data. It filters deleted messages, media placeholders, URLs and system noise, then creates sliding window conversation pairs in JSONL format. The training workflow uses 4 bit QLoRA through Unsloth and supports several model export formats.",features:["Recursive WhatsApp export extraction and cleaning","Hugging Face chat template JSONL generation","Dataset validation and repair utilities","Memory efficient QLoRA fine tuning","Merged 16 bit, merged 4 bit, GGUF and LoRA exports","Training configurations for Kaggle, Colab and RunPod"],note:"Conversation exports can contain sensitive personal information. The README keeps raw and cleaned datasets out of version control by default."},

    {name:"Prism",repo:"Prism",group:"AI & Systems",stack:["Node.js","Express","Vanilla JavaScript","Groq","Llama 3.1"],tagline:"An AI presentation studio that generates structured slide decks and PDF exports.",description:"Prism turns a topic, context and selected visual theme into a complete slide deck. Groq's Llama 3.1 8B generates a structured outline and speaker notes. A separate deterministic renderer builds SVG charts and diagrams locally, then the browser presents the deck and exports a standard 16:9 PDF.",features:["Two phase outline and visual generation pipeline","Twelve visual themes and six visualization types","Charts and diagrams rendered locally as SVG","Speaker notes and keyboard slide navigation","Strict bullet limits and server side input sanitization","Widescreen PDF export through jsPDF and html2canvas"],note:"The model is instructed to avoid invented statistics. Visuals are rendered from structured data rather than accepting raw model generated SVG."},
    {name:"GHFolio",repo:"GHFolio",group:"Developer Tools",stack:["HTML","CSS","JavaScript","GitHub REST API"],tagline:"A browser native GitHub portfolio builder from a username.",description:"GH.FOLIO fetches public GitHub profile and repository data and turns it into a shareable developer portfolio. It includes landing, loading and portfolio states, repository sorting, language filters, quick search, theme controls, Markdown profile generation and local preference persistence.",features:["Username driven profile generation","Repository sorting, filters and search","Light and dark themes with accent choices","Markdown profile generation and copy","Local preferences and recent lookup persistence"],note:"The core application runs in the browser and uses public GitHub data."},
    {name:"Medic",repo:"medic",group:"Apps & Platforms",stack:["Flutter","Dart","OCR","Text to Speech"],tagline:"A smart medicine label scanner with OCR, speech and reminders.",description:"Medic is a mobile medicine label scanning application. Its README documents an OCR, text to speech and reminder focused workflow intended to make medicine label information easier to capture and review.",features:["Medicine label scanning and text extraction","Text to speech support for reading captured information","Medicine reminder workflow","Mobile application architecture and platform permissions","Accessibility and privacy considerations"],note:"The README describes label assistance features. It should not be presented as a diagnostic or medication prescribing system."},
    {name:"Fauna Animalia",repo:"fauna-Animalia",group:"AI & Systems",stack:["React 19","TypeScript","Vite","Gemini","Leaflet"],tagline:"Camera based wildlife identification with a local specimen vault.",description:"Fauna Animalia lets users photograph a creature and request a structured species identification from Gemini. It checks for duplicate scientific names, records timestamps and geolocation, and stores observations in local browser storage. The interface includes a taxonomic specimen vault, map view and achievement tracking.",features:["Camera capture and AI species identification","Structured taxonomy and trait output","Duplicate detection by scientific name","Timestamped and geolocated specimen records","Local specimen vault, map and achievements"],note:"The README says there is no backend. The Gemini API key is used by the client application."},
    {name:"Skin Cancer Detection",repo:"skin-cancer-detection",group:"AI & Systems",stack:["Python","TensorFlow","Keras","scikit-learn"],tagline:"A custom VGG style CNN for nine class dermoscopy image classification.",description:"This Python training pipeline loads labelled dermoscopy images, applies augmentation, computes class weights and trains a custom three block VGG style convolutional network using TensorFlow and Keras. It saves the model and produces a scikit learn classification report for nine skin condition classes.",features:["Nine class dermoscopy image dataset","Custom three block VGG style CNN","Training only image augmentation","Class weighted training","Early stopping and model checkpointing","Classification report"],note:"This is a machine learning project, not a clinically validated diagnostic system."},
    {name:"A.R.T.E.M.I.S.S",repo:"A.R.T.E.M.I.S.S",group:"AI & Systems",stack:["Python","PyTorch","Telegram Bot API","Flask","Vision Transformer"],tagline:"Telegram group moderation using AI based visual content classification.",description:"A.R.T.E.M.I.S.S. monitors photos, videos and GIFs posted to Telegram groups and classifies visual content with a Vision Transformer. Its moderation workflow can remove flagged posts, warn users, ban repeat offenders and notify administrators. The repository also documents persistent state and a Flask dashboard for activity.",features:["Image and video moderation for Telegram groups","Vision Transformer based content classification","Automated deletion and user warnings","Repeat offender handling and administrator alerts","Flask activity dashboard"],note:"Automated moderation can misclassify content. Human review and clear group rules remain important."},
    {name:"RedditDNA",repo:"RedditDNA",group:"AI & Systems",stack:["React","Vite","JavaScript","Groq","Llama 3.3 70B"],tagline:"An OSINT demonstration exploring what public Reddit activity can reveal.",description:"RedditDNA collects public Reddit profile signals and uses an LLM to produce an analysis of activity patterns, writing style, topic clusters and possible behavioral traits. Its README frames the project as a demonstration of OSINT potential and a warning about digital footprints.",features:["Public karma, account age and activity metrics","Trophy and community footprint summaries","Writing style and topic cluster analysis","LLM generated behavioral interpretation","Shareable analysis URLs","Browser based interface using Groq"],note:"Demographic and psychological inferences are speculative, may be inaccurate and should not be treated as facts about a person."},
    {name:"GodView",repo:"GodView",group:"Developer Tools",stack:["JavaScript","ES Modules","Leaflet"],tagline:"A zero build, drop in monitoring dashboard for any container element.",description:"GodView is a lightweight ES6 dashboard module that turns a div into a configurable monitoring interface. It provides authentication, geospatial mapping through Leaflet, stat cards with custom aggregation functions, live search and CSV export without a framework or build pipeline.",features:["Drop in dashboard module with scoped CSS","Authentication and configurable data source","Leaflet geospatial map","Custom stat cards and aggregation functions","Live search and CSV export","Zero build step and no runtime dependency beyond Leaflet"],note:"The README describes a two file module with rendering, data fetching, map management and export lifecycle owned by one class."},
    {name:"ModLedger",repo:"ModLedger",group:"Developer Tools",stack:["HTML","CSS","JavaScript","Reddit API","localStorage"],tagline:"A local browser ledger for Reddit account suspension checks.",description:"ModLedger is a static, single page moderation utility for keeping a local record of Reddit accounts and checking their suspension status through the Reddit API. It provides a compact ledger view and CSV export without a backend, database or build pipeline.",features:["Local account ledger","Reddit API suspension checks","Compact status view","CSV export","No backend or build step"],note:"The ledger is stored in the current browser and is not a synchronized multi user database."},
    {name:"QRE",repo:"QRE",group:"Developer Tools",stack:["HTML","CSS","JavaScript"],tagline:"A single file resume builder with a live A4 preview.",description:"QRE is a self contained, zero dependency resume builder that runs entirely in the browser. Form input updates a live A4 preview, with 18 templates, typography pairings, accent colors, optional GitHub repository import, local profile save and load, and print to PDF.",features:["18 resume templates","Live A4 preview","Typography and accent color choices","Optional GitHub repository import","Local profile save and load","Print to PDF"],note:"The application is a single HTML file with no backend or build step."},
    {name:"Rogue Markdown Studio X",repo:"rogue-markdown-studio-x",group:"Developer Tools",stack:["HTML","CSS","JavaScript","Markdown","KaTeX","Mermaid"],tagline:"A browser based Markdown workspace with live preview, maths and diagrams.",description:"Rogue Markdown Studio X is a static, single page Markdown editing workspace. It provides a split screen editor and live preview for GitHub Flavoured Markdown, syntax highlighting, LaTeX mathematical typesetting and Mermaid diagrams, with CDN loaded libraries and a reduced built in rendering path when offline.",features:["Split screen Markdown editor and preview","GitHub Flavoured Markdown rendering","Syntax highlighting","LaTeX mathematics","Mermaid diagram rendering","Reduced offline rendering mode"],note:"The README describes the main workspace as a single static HTML file."},
    {name:"WRDHOUND",repo:"WRDHOUND",group:"Games & Experiments",stack:["JavaScript","PWA","Graph Search"],tagline:"A tactical four letter word ladder against a deterministic pursuer.",description:"WRDHOUND is a word strategy puzzle. Change exactly one letter per move to reach the target while a deterministic Hound advances after each non winning move. Success requires a dictionary valid path that is also safe from pursuit.",features:["3,889 unique four letter words in the dictionary","Deterministic Hound pursuit rules","Campaign progression and shareable challenges","Scoring, hints and move budget","Themes, result sharing and installable PWA","Offline support and testable game engine"],note:"The README documents a browser game with no framework, build step or game server."},
    {name:"WRDLiNK Web",repo:"WRDLiNK-Web",group:"Games & Experiments",stack:["JavaScript","HTML","CSS","BFS","PWA"],tagline:"A browser based word ladder game with shortest path hints.",description:"WRDLiNK is a client side word ladder game. Each puzzle gives a four letter start and target word. Players build a valid chain by changing exactly one letter per move. Dictionary validation, graph search, scoring, persistence and sharing run in the browser without a game server or external dictionary API.",features:["Four letter word ladder puzzles","Dictionary validation and duplicate prevention","Breadth first search for shortest distance and path reconstruction","Cumulative hints and campaign scoring","Progress persistence and friend challenge links","Installable PWA with offline play"],note:"A separate Devvit edition exists in the WRDLINK repository."},
    {name:"Valley MailBox",repo:"Valley-MailBox",group:"Apps & Platforms",stack:["JavaScript","Firebase Hosting","Cloud Firestore","Telegram"],tagline:"A Stardew Valley inspired anonymous message box.",description:"Valley MailBox is a pixel art themed web app for receiving anonymous or named messages. Firebase Hosting serves the static application and Cloud Firestore stores submissions. Optional Make.com webhooks can forward new letters to Telegram.",features:["16 bit pixel art interface and falling leaf parallax","Anonymous or named message submissions","Client side validation and character limits","Serverless Firestore storage","Strict Firestore rules validate writes and deny client reads, updates and deletes","Optional Telegram notifications through Make.com"],note:"The README describes private submissions enforced through Firestore security rules."},
    {name:"ConverToe",repo:"ConverToe",group:"Desktop Utilities",stack:["Python","CustomTkinter","FFmpeg","Pillow"],tagline:"A local desktop media converter with drag and drop.",description:"ConverToe is a lightweight Python desktop utility for converting one image or video at a time. It detects the input type, lets users choose an output format and delegates media work to FFmpeg or Pillow while keeping the interface responsive.",features:["Drag and drop with file picker fallback","Automatic image and video detection","Video and audio export to MP3, WAV, FLAC or AAC","Image export to PNG, JPEG, WebP or PDF","Output folder selection","Progress reporting and local only processing"],note:"The README describes a single file desktop app and automatic installation of missing Python dependencies on launch."},
    {name:"Sonnet",repo:"Sonnet",group:"Desktop Utilities",stack:["Python","PyQt5","Librosa","Matplotlib","OpenCV"],tagline:"Desktop audio analysis with image based audio reconstruction.",description:"Sonnet is a PyQt5 desktop application for analyzing WAV, MP3 and FLAC files. It displays waveform, frequency spectrum and spectrogram views in a multi tab interface, and can reconstruct audio from a visualization image using the Griffin Lim algorithm.",features:["Waveform visualization","Frequency spectrum analysis","Spectrogram visualization","Image to audio reconstruction with Griffin Lim","Audio export options"],note:"The README describes this as an audio visualizer and reconstruction tool."},

    {name:"Slice",repo:"Slice",group:"Developer Tools",stack:["HTML","CSS","JavaScript","Canvas API"],tagline:"A browser based image slicer that exports numbered tiles.",description:"Slice turns a selected image into square slices or free form tiles entirely in the browser. Users can drag, crop, move and resize the selection, then download individual PNG tiles or a ZIP archive. Images are not uploaded to a server.",features:["Two to ten square slices or free form tiles","Drag to crop, move and resize controls","Keyboard adjustments","Custom filename prefix and zero padding","Individual PNG and ZIP export","Light and dark themes"],note:"Built with Canvas and File APIs. Processing remains local in the browser."},
    {name:"Raw Sorter",repo:"raw-sorter",group:"Desktop Utilities",stack:["Python","PyQt6","QThread"],tagline:"A safe folder organizer for separating camera JPEGs and RAW originals.",description:"Raw Sorter scans a selected folder and separates finished JPEG files from camera RAW originals into two clean working folders. It previews file counts and sizes before moving anything, uses collision safe names, reports progress and supports undo.",features:["Top level folder scanning","Broad camera RAW extension recognition","Skips macOS metadata and Windows hidden/system files","Collision safe destination names","Background file operations with progress and cancellation","Undo for successfully moved files"],note:"Files move only after the user explicitly selects Organize. Unsupported files remain in place."},
    {name:"Coco",repo:"coco",group:"Apps & Platforms",stack:["Python","PyTorch","YOLOv5","OpenCV"],tagline:"Real time coconut detection from webcam footage.",description:"Coco uses a custom trained YOLOv5 model to detect mature and immature coconuts in a live webcam feed. The Python application runs inference with PyTorch and OpenCV, draws confidence labelled bounding boxes, and saves frames containing detections as timestamped JPEGs through a background worker.",features:["Live webcam inference using a custom YOLOv5 model","Separate mature and immature coconut classes","Confidence thresholding and on frame bounding boxes","Timestamped JPEG capture for frames containing detections","Background image saving queue"],note:"The current source loads best1.pt and uses a 0.67 confidence threshold."},


    {name:"WRDLiNK",repo:"wrdlink",group:"Games & Experiments",stack:["Devvit Web","JavaScript","BFS"],tagline:"The Reddit Devvit edition of the four letter word ladder game.",description:"WRDLINK is a Reddit game built with Devvit Web. Players change one letter at a time using valid four letter words to reach a target. The edition carries over campaign scoring, cumulative BFS hints and responsive controls, with a Reddit inline post launcher and expanded game view.",features:["Four letter word chain puzzles","Server authoritative session, move chain and score","Dictionary validation and duplicate prevention","Breadth first search neighbor lookup and shortest route","Daily challenge, leaderboards, streaks and achievements","Reddit result cards and sharing"],note:"This is the Reddit Devvit edition, distinct from the standalone browser version."},
    {name:"piper",repo:"piper",group:"Desktop Utilities",stack:["Python","Tkinter","yt-dlp","FFmpeg"],tagline:"A small desktop GUI for downloading YouTube video or audio.",description:"Piper is a single file Python desktop application that wraps yt-dlp in a neon dark Tkinter interface. It downloads video with merged audio or extracts audio, lets users choose a save folder and reports live progress without freezing the UI.",features:["Video downloads up to 1080p in MP4","Audio extraction to 192 kbps MP3","Live progress bar and scrolling log","Custom save path with Downloads default","Background thread and thread safe UI updates","Windows, macOS and Linux support"],note:"Use only for content you have permission to download and in accordance with platform terms and copyright law."},
    {name:"Ana",repo:"Ana",group:"AI & Systems",stack:["Python","discord.py","LLM pipeline"],tagline:"A Discord chatbot with conversational timing, mood and per user memory.",description:"Ana is a Discord chatbot designed to behave less like a helpdesk macro and more like an online person. It processes message events through a multi stage AI fallback pipeline, maintains short term channel memory, extracts per user profiles and exposes a keepalive endpoint for hosting platforms.",features:["Message event decisions to ignore, react or reply","Roast, flirt and joke modes","Per channel short term memory","Per user profile extraction and persistence","Cooldowns, low signal skip and ghost typing behavior","Keepalive HTTP endpoint"],note:"Behavior is controlled by cooldowns and probabilistic interaction rules documented in the README."},
    {name:"ADHD",repo:"adhd",group:"AI & Systems",stack:["Python","OpenCV","MediaPipe","scikit-learn","Gemini 1.5 Flash"],tagline:"NeuroSight, a research prototype for eye tracking and handwriting analysis.",description:"NeuroSight combines webcam based eye tracking with handwriting image analysis. Its Python modules use MediaPipe FaceMesh and OpenCV for blink, saccade, fixation and gaze measurements, a scikit learn Random Forest for exploratory ADHD related scoring, and Gemini 1.5 Flash for handwriting pattern analysis related to dyslexia. The README explicitly says it is not a medical device or diagnostic tool.",features:["Real time webcam eye tracking","Blink, saccade, fixation and gaze measurements","Random Forest based exploratory scoring","Gemini handwriting image analysis","Data visualization and saved analysis outputs"],note:"Research and educational software only. The README explicitly says it is not intended for clinical diagnosis of ADHD or dyslexia."},
    {name:"Invictus",repo:"invictus",group:"AI & Systems",stack:["Python","MediaPipe","OpenCV","Random Forest"],tagline:"An experimental webcam based facial cue analysis application.",description:"Invictus extracts 468 facial landmarks per frame with MediaPipe FaceMesh, computes eye and facial movement features, and feeds baseline relative deviations into a Random Forest classifier. A Tkinter interface displays a probability output and charts. The README explicitly describes the system as experimental.",features:["468 point facial landmark extraction","Eye Aspect Ratio, blink rate and facial asymmetry features","Microexpression velocity and emotion signals","Baseline relative feature analysis","Random Forest probability output","Tkinter GUI with background capture and charts"],note:"This is not a scientifically validated lie detector. Facial behavior cannot establish whether someone is lying."},
    {name:"PickMe",repo:"pickme",group:"Apps & Platforms",stack:["Vanilla JavaScript","Firebase Firestore","PWA"],tagline:"A romantic web app for pickup lines, private letters and public confessions.",description:"PickMe is a client heavy, serverless PWA for generating pickup lines and sending personalized love letters. Letters can be shared through secret six character codes or published to a public wall. Firestore stores letters and likes, while a service worker supports offline caching.",features:["130 plus pickup lines across multiple styles and languages","Personalized love letters up to 1,000 characters","Secret six character letter codes","Animated surprise page with hearts and rose petals","Public wall with sorting and likes","WhatsApp sharing, dark mode and PWA offline support"],note:"The README documents Firebase Firestore and optional location functionality. Review privacy and security settings before deployment."},
    {name:"ModGlow",repo:"modglow",group:"Developer Tools",stack:["Reddit Devvit","JavaScript"],tagline:"A moderator tool for polished, customizable subreddit announcements.",description:"ModGlow helps subreddit moderators create clear announcement comments for rule changes, community updates, event notices and reminders. It offers predefined announcement styles, Markdown formatting and two layouts, then publishes a pinned top level moderator comment through the ModGlow app account.",features:["Important, Notice, Reminder and Announcement styles","Full message below image or shorter text inside image","Markdown formatting support","Typography controls and optional rules link","Preview before publishing","Edit and delete supported announcements"],note:"Only moderators with permission to manage posts can create announcements. Posts are published by the app account, not a moderator's personal account."},

    {name:"Dad Jokes Dad Smokes",repo:"Dad-Jokes-Dad-Smokes",group:"Games & Experiments",stack:["HTML","CSS","Vanilla JavaScript"],tagline:"A tiny joke machine with 396 curated dad jokes.",description:"A lightweight web app that serves random dad jokes through a responsive, animated interface. It uses plain HTML, CSS and JavaScript, with no dependencies or build tooling. The joke collection is also available as CSV and plain text data.",features:["396 curated dad jokes","Random joke generator","Responsive desktop and mobile layout","Custom dad character SVG illustration","Copy functionality","CSV and text versions of the joke collection"],note:"Open index.html directly in a browser. No installation or backend is required."},
    {name:"Flirty",repo:"flirty",group:"Apps & Platforms",stack:["Flutter","Dart","Gemini 1.5 Flash"],tagline:"A two persona AI reply generator for charm and wit.",description:"Flirty, documented in the README as Pluto, is a single screen Flutter app that wraps Gemini 1.5 Flash with two distinct response personas. Cupid mode generates romantic pickup lines, while G Man mode produces a more intellectual, wit forward reply. Both use the same model with different system prompts.",features:["Cupid romantic reply mode","G Man witty and intellectual response mode","Persona toggle changes the visual identity","Gemini REST API integration","Local widget state with no chat history or onboarding","Environment based API key configuration"],note:"The README calls the application Pluto. The repository name is Flirty."},
    {name:"Simple Obstacle Avoidance Robot",repo:"simple-obstacle-avoidance-robot",group:"Hardware & Robotics",stack:["Arduino","C++","Ultrasonic Sensor"],tagline:"An Arduino robot that detects obstacles and steers around them.",description:"Super Ultra 1 is an autonomous obstacle avoidance robot. An ultrasonic sensor measures distance ahead and an Arduino controls two DC motors through a motor driver. When an obstacle is detected, the robot performs predefined turns to avoid collision.",features:["Arduino based control","Ultrasonic distance measurement","Two DC motor drive","Motor driver direction control","Documented pin mapping and circuit connections","Predefined obstacle avoidance movement algorithm"],note:"The README documents the hardware components, pin configuration and power supply requirements."}
  ];
  const excluded=["cheat sheet","cheat_sheet","coco scheduler","widget templates","pyloan","companion"];
  const projects=allProjects.filter(p=>{
    const key=(p.name+" "+p.repo).toLowerCase().replace(/[-_]+/g," ");
    return !excluded.some(term=>key.includes(term.replace(/[-_]+/g," ")));
  });
  const section=document.getElementById("project-experience"),stage=document.getElementById("project-stage"),field=document.getElementById("repo-grid");
  const indexDialog=document.getElementById("project-index"),indexList=document.getElementById("repo-index-list"),search=document.getElementById("repo-search"),filtersHost=document.getElementById("repo-filters"),countNode=document.getElementById("repo-count");
  const currentNode=document.getElementById("project-current"),groupNode=document.getElementById("project-current-group"),currentNameNode=document.getElementById("project-current-name"),projectTotalNode=document.getElementById("project-total"),progress=document.getElementById("project-progress"),announcement=document.getElementById("project-announcement"),detailDialog=document.getElementById("repo-detail-dialog");
  const viewButtons=[...document.querySelectorAll("[data-view]")];
  if(!section||!stage||!field||!indexDialog||!indexList||!filtersHost)return;
  const groups=["All work","Featured",...new Set(projects.map(p=>p.group))];
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const repoUrl=p=>"https://github.com/Kaelith69/"+encodeURIComponent(p.repo);
  const readmeUrl=p=>repoUrl(p)+((p.repo==="Sonnet"||p.repo==="ADHD")?"/blob/main/readme.md":"/blob/main/README.md");
  const kind=p=>({"AI & Systems":"ai","Apps & Platforms":"app","Developer Tools":"code","Desktop Utilities":"desktop","Games & Experiments":"game","Hardware & Robotics":"hardware"}[p.group]||"editorial");
  const accent=p=>({"AI & Systems":"#D7FF36","Apps & Platforms":"#245BFF","Developer Tools":"#FF3D86","Desktop Utilities":"#FF5A24","Games & Experiments":"#FF3D86","Hardware & Robotics":"#D7FF36"}[p.group]||"#245BFF");

  function art(p,i){
    const type=kind(p),name=esc(p.name),desc=esc(p.tagline);
    const code=Array.from({length:8},(_,n)=>'<i style="--line:'+([88,61,76,44,93,55,70,37][(n+i)%8])+'%"></i>').join("");
    const tiles=Array.from({length:16},(_,n)=>'<i class="tile tile-'+((n+i)%5)+'"></i>').join("");
    if(type==="ai")return '<div class="plane-art-ai"><div class="ai-rail"><i></i><i></i><i></i><i></i></div><div class="ai-center"><div class="ai-orb"></div><div class="ai-message"><i></i><i></i><b></b><i></i></div><div class="ai-result"><i></i><i></i><i></i></div></div><div class="ai-side"><i></i><i></i><i></i></div></div>';
    if(type==="app")return '<div class="plane-art-app"><div class="app-copy"><h3>'+name+'</h3><p>'+desc+'</p><div class="app-action"></div><div class="app-lines"><i></i><i></i><i></i></div></div><div class="app-phone"><i class="phone-camera"></i><i class="phone-hero"></i><i></i><i></i><i></i><b></b></div><div class="app-orbit"></div></div>';
    if(type==="code")return '<div class="plane-art-code"><div class="code-rail"><i></i><i></i><i></i><i></i><i></i></div><div class="code-editor"><div class="code-tabs"><i></i><i></i><i></i></div><div class="code-lines">'+code+'</div></div><div class="code-console"><b></b><i></i><i></i><div></div></div></div>';
    if(type==="desktop")return '<div class="plane-art-desktop"><div class="desktop-side"><b></b><i></i><i></i><i></i><i></i></div><div class="desktop-main"><div class="desktop-tools"><i></i><i></i><i></i></div><div class="desktop-tiles"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="desktop-footer"></div></div></div>';
    if(type==="game")return '<div class="plane-art-game"><div class="game-copy"><h3>'+name+'</h3><p>'+desc+'</p></div><div class="game-board">'+tiles+'</div></div>';
    if(type==="hardware")return '<div class="plane-art-hardware"><div class="hardware-board"><div class="hardware-chip"></div><i></i><i></i><i></i><i></i><span></span></div><div class="hardware-radar"><i></i><i></i><i></i></div></div>';
    return '<div class="plane-art-editorial"><i></i><b></b><em></em><span></span></div>';
  }
  function renderPlane(p,i){
    const name=esc(p.name),visual=kind(p);
    return '<article class="project-plane" data-project-panel data-project="'+esc(p.repo)+'" data-index="'+i+'" role="group" aria-roledescription="slide" aria-label="'+(i+1)+' of '+projects.length+': '+name+'" style="--plane-accent:'+accent(p)+'">'+
      '<button class="plane-hitarea" type="button" data-detail="'+esc(p.repo)+'" aria-label="Open '+name+' project details">'+
      '<div class="plane-screen" data-visual="'+visual+'"><div class="plane-composition"><div class="plane-copy"><h2>'+name+'</h2><p>'+esc(p.tagline)+'</p></div><div class="plane-art" aria-hidden="true">'+art(p,i)+'</div></div></div>'+
      '<span class="plane-caption"><b>'+name+'</b><span>View project</span></span></button></article>';
  }

  let activeGroup="All work",visibleProjects=projects.slice(),activeIndex=0,scrollStep=0,frame=0,mobileMode=false,indexOpen=false,restoreFocus=null,lastAnnounced=-1;
  const desktopSlots=[
    {x:17,y:79,z:-1420,rx:3,ry:27,rz:11,s:.42,o:.12},{x:34,y:71,z:-1220,rx:4,ry:20,rz:8,s:.49,o:.20},
    {x:18,y:47,z:-1040,rx:1,ry:26,rz:-8,s:.56,o:.31},{x:43,y:67,z:-850,rx:2,ry:16,rz:8,s:.63,o:.42},
    {x:64,y:36,z:-650,rx:-3,ry:-17,rz:-6,s:.71,o:.56},{x:81,y:18,z:-440,rx:-4,ry:-22,rz:-8,s:.80,o:.72},
    {x:65,y:48,z:-180,rx:0,ry:-7,rz:2,s:.93,o:.94},{x:48,y:27,z:-410,rx:-2,ry:13,rz:-5,s:.82,o:.78},
    {x:82,y:53,z:-650,rx:3,ry:-17,rz:7,s:.72,o:.57},{x:63,y:75,z:-880,rx:4,ry:-13,rz:7,s:.61,o:.40},
    {x:37,y:85,z:-1110,rx:4,ry:14,rz:10,s:.52,o:.25},{x:88,y:80,z:-1320,rx:4,ry:-22,rz:9,s:.45,o:.15},
    {x:44,y:10,z:-1510,rx:-3,ry:18,rz:-8,s:.38,o:.08}
  ];
  const mobileSlots=[
    {x:-23,y:49,z:-290,rx:0,ry:8,rz:-3,s:.68,o:.32},{x:8,y:49,z:-125,rx:0,ry:4,rz:-2,s:.84,o:.68},
    {x:50,y:48,z:0,rx:0,ry:0,rz:0,s:1,o:1},{x:92,y:47,z:-125,rx:0,ry:-4,rz:2,s:.84,o:.68},
    {x:123,y:46,z:-290,rx:0,ry:-8,rz:3,s:.68,o:.32}
  ];
  const lerp=(a,b,t)=>a+(b-a)*t;
  function getSlot(relative,slots){
    const min=-Math.floor(slots.length/2),rounded=Math.max(min,Math.min(Math.floor(slots.length/2),Math.round(relative)));
    const a=slots[rounded-min],direction=relative-rounded,next=Math.max(0,Math.min(slots.length-1,rounded-min+(direction>=0?1:-1))),b=slots[next],t=Math.min(1,Math.abs(direction));
    const result={};for(const key of Object.keys(a))result[key]=lerp(a[key],b[key],t);return result;
  }
  function wrappedRelative(index){
    const total=projects.length;
    let r=index-activeIndex;
    return ((r+total/2)%total+total)%total-total/2;
  }
  function positionPlanes(){
    const slots=mobileMode?mobileSlots:desktopSlots,half=Math.floor(slots.length/2);
    field.querySelectorAll("[data-project-panel]").forEach(plane=>{
      const relative=wrappedRelative(Number(plane.dataset.index)),visible=relative>=-half-.55&&relative<=half+.55,trigger=plane.querySelector(".plane-hitarea");
      plane.hidden=!visible;
      if(!visible){trigger.disabled=true;trigger.removeAttribute("aria-current");plane.setAttribute("aria-hidden","true");return;}
      const v=getSlot(Math.max(-half,Math.min(half,relative)),slots);
      plane.style.setProperty("--plane-x",v.x+"%");plane.style.setProperty("--plane-y",v.y+"%");
      plane.style.setProperty("--plane-z",v.z+"px");plane.style.setProperty("--plane-rx",v.rx+"deg");
      plane.style.setProperty("--plane-ry",v.ry+"deg");plane.style.setProperty("--plane-rz",v.rz+"deg");
      plane.style.setProperty("--plane-scale",v.s);plane.style.setProperty("--plane-opacity",v.o);
      plane.style.zIndex=String(1600+Math.round(v.z)+Math.round(v.o*100));
      plane.style.transform="translate3d(-50%, -50%, "+v.z+"px) rotateX("+v.rx+"deg) rotateY("+v.ry+"deg) rotateZ("+v.rz+"deg) scale("+v.s+")";
      const accessible=mobileMode?Math.abs(relative)<.5:v.o >= .34;
      trigger.disabled=!accessible;
      plane.setAttribute("aria-hidden",String(!accessible));
      if(Math.abs(relative)<.5)trigger.setAttribute("aria-current","true");
      else trigger.removeAttribute("aria-current");
      plane.classList.toggle("is-current",Math.abs(relative)<.5);
      plane.classList.toggle("is-near",Math.abs(relative)<1.6);
    });
    const current=projects[Math.max(0,Math.min(projects.length-1,Math.round(activeIndex)))];
    if(current){
      if(currentNode)currentNode.textContent=String(Math.round(activeIndex)+1).padStart(2,"0")+" / "+String(projects.length).padStart(2,"0");
      if(groupNode)groupNode.textContent=current.group.toUpperCase();
      if(currentNameNode)currentNameNode.textContent=current.name;
      if(projectTotalNode)projectTotalNode.textContent=String(projects.length).padStart(2,"0");
      if(progress){
        progress.style.transform="scaleX("+((activeIndex+1)/projects.length)+")";
        const track=document.querySelector(".project-progress-track");
        track?.setAttribute("aria-valuemax",String(projects.length));
        track?.setAttribute("aria-valuenow",String(Math.round(activeIndex)+1));
        track?.setAttribute("aria-valuetext","Project "+(Math.round(activeIndex)+1)+" of "+projects.length);
      }
      if(announcement&&Math.round(activeIndex)!==lastAnnounced){announcement.textContent=current.name;lastAnnounced=Math.round(activeIndex);}
    }

  }
  function buildIndex(){
    const term=(search?.value||"").trim().toLowerCase();
    visibleProjects=projects.filter(p=>{
      const data=[p.name,p.group,p.tagline,p.description,p.stack.join(" "),p.features.join(" ")].join(" ").toLowerCase();
      return (activeGroup==="All work"||(activeGroup==="Featured"?p.featured:p.group===activeGroup))&&data.includes(term);
    });
    if(countNode)countNode.textContent=String(visibleProjects.length).padStart(2,"0");
    indexList.innerHTML=visibleProjects.map(p=>{
      const i=projects.indexOf(p);
      return '<button class="project-index-row" type="button" data-jump="'+i+'"><span class="project-index-copy"><b>'+esc(p.name)+'</b><small>'+esc(p.tagline)+'</small></span><span class="project-index-stack">'+p.stack.slice(0,3).map(esc).join(" · ")+'</span><span class="project-index-group">'+esc(p.group)+'</span><i aria-hidden="true">↗</i></button>';
    }).join("")||'<p class="project-index-empty">No projects match this search.</p>';
  }
  function setView(view){viewButtons.forEach(b=>{const active=b.dataset.view===view;b.classList.toggle("is-active",active);b.setAttribute("aria-pressed",String(active));});}
  function openIndex(){
    if(indexOpen)return;
    restoreFocus=document.activeElement;indexOpen=true;buildIndex();setView("index");indexDialog.showModal();
    requestAnimationFrame(()=>search?.focus({preventScroll:true}));
  }
  function closeIndex(){
    if(!indexOpen)return;
    indexOpen=false;
    indexDialog.close();
    setView("overview");
  }
  function jump(index){
    const target=Math.max(0,Math.min(projects.length-1,index));
    if(mobileMode){activeIndex=target;positionPlanes();return;}
    activeIndex=target;
    positionPlanes();
    const top=section.getBoundingClientRect().top+window.scrollY;
    window.scrollTo({top:top+target*scrollStep,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }
  function measureScene(){
    mobileMode=matchMedia("(max-width: 760px), (pointer: coarse) and (max-width: 1024px)").matches;
    if(mobileMode)section.style.height="100svh";
    else{scrollStep=Math.max(440,innerHeight*.62);section.style.height=(innerHeight+Math.max(0,projects.length-1)*scrollStep)+"px";updateFromScroll();}
    stage.classList.toggle("is-mobile-scene",mobileMode);positionPlanes();
  }
  function updateFromScroll(){
    const top=section.getBoundingClientRect().top+scrollY;
    activeIndex=Math.max(0,Math.min(projects.length-1,(scrollY-top)/scrollStep));positionPlanes();
  }
  function schedule(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(mobileMode||indexOpen)return;
      const bounds=section.getBoundingClientRect();
      if(bounds.bottom<=0||bounds.top>=innerHeight)return;
      updateFromScroll();
    });
  }
  function stepProject(delta){
    if(indexOpen)return;
    if(mobileMode){activeIndex=Math.max(0,Math.min(projects.length-1,Math.round(activeIndex)+delta));positionPlanes();}
    else jump(Math.round(activeIndex)+delta);
  }

  filtersHost.innerHTML=groups.map((g,i)=>'<button type="button" class="project-filter'+(!i?' is-active':'')+'" data-filter="'+esc(g)+'" aria-pressed="'+(!i)+'">'+esc(g)+'</button>').join("");
  field.innerHTML=projects.map(renderPlane).join("");buildIndex();measureScene();
  filtersHost.addEventListener("click",e=>{
    const button=e.target.closest("[data-filter]");if(!button)return;
    activeGroup=button.dataset.filter;
    filtersHost.querySelectorAll("[data-filter]").forEach(item=>{const active=item===button;item.classList.toggle("is-active",active);item.setAttribute("aria-pressed",String(active));});buildIndex();
  });
  search?.addEventListener("input",buildIndex);
  indexList.addEventListener("click",e=>{
    const button=e.target.closest("[data-jump]");if(!button)return;
    const target=Number(button.dataset.jump);
    if(mobileMode){activeIndex=target;positionPlanes();}
    else{activeIndex=target;positionPlanes();const top=section.getBoundingClientRect().top+scrollY;window.scrollTo({top:top+target*scrollStep,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
    closeIndex();
  });
  viewButtons.forEach(button=>button.addEventListener("click",()=>button.dataset.view==="index"?openIndex():closeIndex()));
  document.querySelector("[data-index-close]")?.addEventListener("click",closeIndex);
  indexDialog.addEventListener("click",event=>{if(event.target===indexDialog)closeIndex();});
  document.querySelectorAll("[data-step]").forEach(button=>button.addEventListener("click",()=>stepProject(Number(button.dataset.step))));
  indexDialog.addEventListener("cancel",()=>{indexOpen=false;setView("overview");});
  indexDialog.addEventListener("close",()=>{
    if(indexOpen){indexOpen=false;setView("overview");}
    const target=restoreFocus;
    restoreFocus=null;
    target?.focus?.({preventScroll:true});
  });
  window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",measureScene,{passive:true});

  let detailRestoreFocus=null;
  let touchStart=null,swipeConsumed=false;
  stage.addEventListener("pointerdown",e=>{
    if(!mobileMode||e.pointerType==="mouse"||e.target.closest("[data-view], [data-step]"))return;
    swipeConsumed=false;
    touchStart={x:e.clientX,y:e.clientY,id:e.pointerId};
  },{passive:true});
  stage.addEventListener("pointerup",e=>{
    if(!touchStart||e.pointerId!==touchStart.id)return;
    const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.15){
      swipeConsumed=true;
      stepProject(dx<0?1:-1);
    }
    touchStart=null;
  },{passive:true});
  stage.addEventListener("pointercancel",()=>{touchStart=null;swipeConsumed=false;});
  stage.addEventListener("click",e=>{
    if(!swipeConsumed)return;
    swipeConsumed=false;
    if(e.detail>0&&e.target.closest("[data-detail]")){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  stage.addEventListener("pointermove",e=>{
    if(mobileMode||e.pointerType!=="mouse")return;
    const r=stage.getBoundingClientRect();
    stage.style.setProperty("--pointer-x",(((e.clientX-r.left)/r.width)-.5)*7+"%");
    stage.style.setProperty("--pointer-y",(((e.clientY-r.top)/r.height)-.5)*5+"%");
  },{passive:true});
  stage.addEventListener("pointerleave",()=>{stage.style.setProperty("--pointer-x","0%");stage.style.setProperty("--pointer-y","0%");});
  window.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&indexOpen){closeIndex();return;}
    if(indexOpen||detailDialog?.open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    if(!section.contains(e.target)&&e.target!==document.body&&e.target!==document.documentElement)return;
    if(e.target.closest("[data-view], [data-step]"))return;
    if(e.key==="ArrowRight"){e.preventDefault();stepProject(1);}
    if(e.key==="ArrowLeft"){e.preventDefault();stepProject(-1);}
  },true);
  if(detailDialog){
    detailDialog.querySelector("[data-dialog-close]")?.addEventListener("click",()=>detailDialog.close());
    detailDialog.addEventListener("click",e=>{if(e.target===detailDialog)detailDialog.close();});
    detailDialog.addEventListener("close",()=>{
      const target=detailRestoreFocus;detailRestoreFocus=null;
      if(target?.isConnected)requestAnimationFrame(()=>target.focus({preventScroll:true}));
    });
    field.addEventListener("click",e=>{
      const trigger=e.target.closest("[data-detail]");if(!trigger)return;
      const project=projects.find(p=>p.repo===trigger.dataset.detail);if(!project)return;
      detailRestoreFocus=trigger;
      detailDialog.querySelector(".repo-detail-content").innerHTML=
        '<p class="repo-detail-eyebrow">'+esc(project.group)+(project.featured?' · FEATURED':'')+'</p>'+
        '<h2 id="repo-detail-title">'+esc(project.name)+'</h2>'+
        '<p class="repo-detail-tagline">'+esc(project.tagline)+'</p>'+
        '<p class="repo-detail-description">'+esc(project.description)+'</p>'+
        '<h3>What it includes</h3><ul>'+project.features.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul>'+
        '<h3>Built with</h3><div class="repo-detail-stack">'+project.stack.map(x=>'<span>'+esc(x)+'</span>').join("")+'</div>'+
        '<p class="repo-detail-note">'+esc(project.note)+'</p>'+
        '<div class="repo-detail-links"><a href="'+repoUrl(project)+'" target="_blank" rel="noopener noreferrer">Repository ↗</a><a href="'+readmeUrl(project)+'" target="_blank" rel="noopener noreferrer">Read README ↗</a></div>';
      detailDialog.showModal();
    });
  }
  window.addEventListener("load",measureScene,{once:true});
})();