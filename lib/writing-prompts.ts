export type WritingPrompt = {
  id: string;
  category: string;
  title: string;
  prompt: string;
};

// 人工编写的开放式练习；不将参考诗句自动写入正文。
export const writingPrompts: WritingPrompt[] = [
  {
    id: "image-light",
    category: "观察画面",
    title: "光落在哪里",
    prompt:
      "留意摘句中的光或颜色。回想一个真实的时刻，用两行写出光落在什么地方，以及它照见了什么。",
  },
  {
    id: "image-sound",
    category: "观察画面",
    title: "听见画面",
    prompt:
      "想象摘句里的声音，也留意没有声音的地方。写一个场景，让声音和安静各出现一次。",
  },
  {
    id: "image-distance",
    category: "观察画面",
    title: "远近之间",
    prompt:
      "从摘句中找一个近处和一个远处的细节。换成自己熟悉的地点，写出目光如何移动。",
  },
  {
    id: "image-object",
    category: "观察画面",
    title: "一件小物",
    prompt:
      "挑出一个吸引你的物件。写它的形状、触感或位置，让读者从细节中感受气氛。",
  },
  {
    id: "image-motion",
    category: "观察画面",
    title: "动与静",
    prompt: "观察摘句里运动和静止的事物。写一个小动作，再写它周围不动的景物。",
  },
  {
    id: "image-senses",
    category: "观察画面",
    title: "换一种感官",
    prompt:
      "试着把摘句中的视觉画面转向气味、触感或声音，用自己的经验重新写一个场景。",
  },
  {
    id: "structure-pair",
    category: "借用手法",
    title: "并置两幅画",
    prompt:
      "留意摘句中并排出现的事物。写两幅彼此关联的小画面，让它们共同暗示一种心情。",
  },
  {
    id: "structure-turn",
    category: "借用手法",
    title: "让诗转身",
    prompt:
      "先写眼前的景，再用下一行转向一个想法或记忆。试试不使用‘想起’这个词。",
  },
  {
    id: "structure-repeat",
    category: "借用手法",
    title: "重复与变化",
    prompt:
      "选择一个词或短语，在诗中出现两次；第二次让它的处境或含义发生一点变化。",
  },
  {
    id: "structure-question",
    category: "借用手法",
    title: "留一个问题",
    prompt:
      "从摘句的画面出发写一个问题，再用一个具体细节回应它，不必给出确定答案。",
  },
  {
    id: "structure-ending",
    category: "借用手法",
    title: "以物作结",
    prompt:
      "写一段情绪或经历，最后不用解释感受，只留下一个能承载它的物件或动作。",
  },
  {
    id: "structure-space",
    category: "借用手法",
    title: "给空白留位置",
    prompt:
      "写三到五行诗，删去一句解释，让前后的画面自己建立联系。读一读留白是否仍可理解。",
  },
  {
    id: "reverse-place",
    category: "换个角度",
    title: "把场景搬走",
    prompt:
      "把摘句中的场景换到一个完全不同的地点，用新地点的细节重新营造气氛。",
  },
  {
    id: "reverse-time",
    category: "换个角度",
    title: "另一种时辰",
    prompt:
      "将摘句想象成发生在不同的时辰，写下光线、声音或人的行动会如何改变。",
  },
  {
    id: "reverse-view",
    category: "换个角度",
    title: "让物件开口",
    prompt: "选一个场景中的物件，以它的视角写下所见。它会注意到人忽略的什么？",
  },
  {
    id: "reverse-mood",
    category: "换个角度",
    title: "改变气氛",
    prompt:
      "保留你在摘句中注意到的一类事物，写出一种不同的气氛，看看哪些细节发生了变化。",
  },
  {
    id: "reverse-answer",
    category: "换个角度",
    title: "写一封回信",
    prompt:
      "把摘句当作一位陌生人说的话。用自己的经历回应它，可以赞同、犹豫，也可以提出疑问。",
  },
  {
    id: "reverse-absence",
    category: "换个角度",
    title: "写缺席的人",
    prompt: "写一个人离开后的场景，不直接提及这个人，用留下的痕迹表达其存在。",
  },
  {
    id: "memory-place",
    category: "联系生活",
    title: "记忆中的地点",
    prompt:
      "回想摘句让你想到的一个地方。写下那里独有的两个细节，再写此刻你与它的距离。",
  },
  {
    id: "memory-day",
    category: "联系生活",
    title: "今天的一瞬",
    prompt:
      "从今天挑一个很短的瞬间，用三行记录：看到了什么、发生了什么、什么仍留在心里。",
  },
  {
    id: "memory-person",
    category: "联系生活",
    title: "给一个人",
    prompt:
      "想起一位你牵挂的人。不要先写关系或感情，先写一个只有你们知道的小动作。",
  },
  {
    id: "memory-journey",
    category: "联系生活",
    title: "路上的片刻",
    prompt:
      "写一次真实的等待或行程：一个声音、一处光线，以及你没有说出口的一句话。",
  },
  {
    id: "memory-season",
    category: "联系生活",
    title: "你的季节",
    prompt:
      "摘句让你想到什么季节？写下属于那个季节的一个具体细节，不使用季节名称。",
  },
  {
    id: "memory-letter",
    category: "联系生活",
    title: "写给过去的自己",
    prompt:
      "用摘句带来的感受，写几行给过去的自己。可以只写你希望对方留意的一件小事。",
  },
];
