/** Stage 3.4 test catalog: cards transcribed from the client's "Артефакты" worksheet.
 * Only effects backed by explicit server handlers are included in the draft pool.
 * Original rows and descriptions remain traceable by ID art-XXX. */
import type { ArtifactCard } from '@samopalka/shared';
export const ARTIFACTS_C: readonly ArtifactCard[] = [
  {
    "id": "artifact-v4-015",
    "title": "Грань · Удар, Все, 1",
    "description": "Заменяет сторону на \"Удар, Все, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Все, 1",
      "words": [
        "удар",
        "все"
      ]
    }
  },
  {
    "id": "artifact-v4-017",
    "title": "Грань · Удар, Издыхание, 1",
    "description": "Заменяет сторону на \"Удар, Издыхание, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Издыхание, 1",
      "words": [
        "удар",
        "издыхание"
      ]
    }
  },
  {
    "id": "artifact-v4-018",
    "title": "Грань · Удар, Милость, 1",
    "description": "Заменяет сторону на \"Удар, Милость, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Милость, 1",
      "words": [
        "удар",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-021",
    "title": "Грань · Удар, Упреждение, 1",
    "description": "Заменяет сторону на \"Удар, Упреждение, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Упреждение, 1",
      "words": [
        "удар",
        "упреждение"
      ]
    }
  },
  {
    "id": "artifact-v4-028",
    "title": "Грань · Оглушение",
    "description": "Заменяет сторону на \"Оглушение\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 0,
      "label": "Оглушение",
      "words": [
        "оглушение"
      ]
    }
  },
  {
    "id": "artifact-v4-030",
    "title": "Грань · Удар, Сталь, 1",
    "description": "Заменяет сторону на \"Удар, Сталь, 1\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Сталь, 1",
      "words": [
        "удар",
        "сталь"
      ]
    }
  },
  {
    "id": "artifact-v4-034",
    "title": "Грань · Щит, Лечение, Упреждение, 1",
    "description": "Заменяет сторону на \"Щит, Лечение, Упреждение, 1\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Лечение, Упреждение, 1",
      "words": [
        "щит",
        "лечение",
        "упреждение"
      ]
    }
  },
  {
    "id": "artifact-v4-042",
    "title": "Грань · Лечение, Все раненые, 2",
    "description": "Заменяет сторону на \"Лечение, Все раненые, 2\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Все раненые, 2",
      "words": [
        "лечение",
        "все раненые"
      ]
    }
  },
  {
    "id": "artifact-v4-047",
    "title": "Грань · Лечение, Скорбь, 1",
    "description": "Заменяет сторону на \"Лечение, Скорбь, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Скорбь, 1",
      "words": [
        "лечение",
        "скорбь"
      ]
    }
  },
  {
    "id": "artifact-v4-050",
    "title": "Грань · Уворот, 1",
    "description": "Заменяет сторону на \"Уворот, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 1,
      "label": "Уворот, 1",
      "words": [
        "уворот"
      ]
    }
  },
  {
    "id": "artifact-v4-063",
    "title": "Грань · Мана, Издыхание, 1",
    "description": "Заменяет сторону на \"Мана, Издыхание, 1\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 1,
      "label": "Мана, Издыхание, 1",
      "words": [
        "мана",
        "издыхание"
      ]
    }
  },
  {
    "id": "artifact-v4-064",
    "title": "Грань · Мана, Скорбь, 1",
    "description": "Заменяет сторону на \"Мана, Скорбь, 1\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 1,
      "label": "Мана, Скорбь, 1",
      "words": [
        "мана",
        "скорбь"
      ]
    }
  },
  {
    "id": "artifact-v4-066",
    "title": "Грань · Мана, Энергия, 0",
    "description": "Заменяет сторону на \"Мана, Энергия, 0\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 0,
      "label": "Мана, Энергия, 0",
      "words": [
        "мана",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-074",
    "title": "Грань · Удар, СамоЛечение, СамоЩит, Мана, Скорбь, 0",
    "description": "Заменяет сторону на \"Удар, СамоЛечение, СамоЩит, Мана, Скорбь, 0\"",
    "group": "Унив",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 0,
      "label": "Удар, СамоЛечение, СамоЩит, Мана, Скорбь, 0",
      "words": [
        "удар",
        "самолечение",
        "самощит",
        "мана",
        "скорбь"
      ]
    }
  },
  {
    "id": "artifact-v4-086",
    "title": "Грань · Удар, Издыхание, 2",
    "description": "Заменяет сторону на \"Удар, Издыхание, 2\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Издыхание, 2",
      "words": [
        "удар",
        "издыхание"
      ]
    }
  },
  {
    "id": "artifact-v4-087",
    "title": "Грань · Удар, Кровожадность, 0",
    "description": "Заменяет сторону на \"Удар, Кровожадность, 0\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 0,
      "label": "Удар, Кровожадность, 0",
      "words": [
        "удар",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-088",
    "title": "Грань · Удар, Милость, 2",
    "description": "Заменяет сторону на \"Удар, Милость, 2\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Милость, 2",
      "words": [
        "удар",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-097",
    "title": "Грань · Удар, Тяжесть, 4",
    "description": "Заменяет сторону на \"Удар, Тяжесть, 4\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Тяжесть, 4",
      "words": [
        "удар",
        "тяжесть"
      ]
    }
  },
  {
    "id": "artifact-v4-101",
    "title": "Грань · Щит, Кровожадность, 0",
    "description": "Заменяет сторону на \"Щит, Кровожадность, 0\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 0,
      "label": "Щит, Кровожадность, 0",
      "words": [
        "щит",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-102",
    "title": "Грань · Щит, Милость, 2",
    "description": "Заменяет сторону на \"Щит, Милость, 2\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Милость, 2",
      "words": [
        "щит",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-106",
    "title": "Грань · Щит, Сталь, 2",
    "description": "Заменяет сторону на \"Щит, Сталь, 2\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Сталь, 2",
      "words": [
        "щит",
        "сталь"
      ]
    }
  },
  {
    "id": "artifact-v4-107",
    "title": "Грань · Щит, Эго, 2",
    "description": "Заменяет сторону на \"Щит, Эго, 2\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Эго, 2",
      "words": [
        "щит",
        "эго"
      ]
    }
  },
  {
    "id": "artifact-v4-114",
    "title": "Грань · Лечение, Все герои, 1",
    "description": "Заменяет сторону на \"Лечение, Все герои, 1\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Все герои, 1",
      "words": [
        "лечение",
        "все герои"
      ]
    }
  },
  {
    "id": "artifact-v4-117",
    "title": "Грань · Лечение, Милость, 2",
    "description": "Заменяет сторону на \"Лечение, Милость, 2\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Милость, 2",
      "words": [
        "лечение",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-120",
    "title": "Грань · Лечение, Эго, 2",
    "description": "Заменяет сторону на \"Лечение, Эго, 2\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Эго, 2",
      "words": [
        "лечение",
        "эго"
      ]
    }
  },
  {
    "id": "artifact-v4-121",
    "title": "Грань · Уворот, СамоУворот, 1",
    "description": "Заменяет сторону на \"Уворот, СамоУворот, 1\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 1,
      "label": "Уворот, СамоУворот, 1",
      "words": [
        "уворот",
        "самоуворот"
      ]
    }
  },
  {
    "id": "artifact-v4-132",
    "title": "Грань · Мана, Издыхание, 2",
    "description": "Заменяет сторону на \"Мана, Издыхание, 2\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 2,
      "label": "Мана, Издыхание, 2",
      "words": [
        "мана",
        "издыхание"
      ]
    }
  },
  {
    "id": "artifact-v4-133",
    "title": "Грань · Мана, Кровожадность, 0",
    "description": "Заменяет сторону на \"Мана, Кровожадность, 0\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 0,
      "label": "Мана, Кровожадность, 0",
      "words": [
        "мана",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-134",
    "title": "Грань · Мана, Энергия, 1",
    "description": "Заменяет сторону на \"Мана, Энергия, 1\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 1,
      "label": "Мана, Энергия, 1",
      "words": [
        "мана",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-135",
    "title": "Грань · Удар, Энергия, 1",
    "description": "Заменяет сторону на \"Удар, Энергия, 1\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Энергия, 1",
      "words": [
        "удар",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-136",
    "title": "Грань · Щит, Энергия, 1",
    "description": "Заменяет сторону на \"Щит, Энергия, 1\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Энергия, 1",
      "words": [
        "щит",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-143",
    "title": "Грань · Лечение, Усиление, 1",
    "description": "Заменяет сторону на \"Лечение, Усиление, 1\"",
    "group": "Унив",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Усиление, 1",
      "words": [
        "лечение",
        "усиление"
      ]
    }
  },
  {
    "id": "artifact-v4-154",
    "title": "Грань · Удар, Издыхание, 3",
    "description": "Заменяет сторону на \"Удар, Издыхание, 3\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Издыхание, 3",
      "words": [
        "удар",
        "издыхание"
      ]
    }
  },
  {
    "id": "artifact-v4-155",
    "title": "Грань · Удар, Милость, 3",
    "description": "Заменяет сторону на \"Удар, Милость, 3\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Милость, 3",
      "words": [
        "удар",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-160",
    "title": "Грань · Удар, Упреждение, 2",
    "description": "Заменяет сторону на \"Удар, Упреждение, 2\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Упреждение, 2",
      "words": [
        "удар",
        "упреждение"
      ]
    }
  },
  {
    "id": "artifact-v4-166",
    "title": "Грань · Удар, Сталь, 2",
    "description": "Заменяет сторону на \"Удар, Сталь, 2\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Сталь, 2",
      "words": [
        "удар",
        "сталь"
      ]
    }
  },
  {
    "id": "artifact-v4-168",
    "title": "Грань · Щит, Все герои, 1",
    "description": "Заменяет сторону на \"Щит, Все герои, 1\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Все герои, 1",
      "words": [
        "щит",
        "все герои"
      ]
    }
  },
  {
    "id": "artifact-v4-171",
    "title": "Грань · Щит, Милость, 3",
    "description": "Заменяет сторону на \"Щит, Милость, 3\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Милость, 3",
      "words": [
        "щит",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-185",
    "title": "Грань · Лечение, Милость, 3",
    "description": "Заменяет сторону на \"Лечение, Милость, 3\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Милость, 3",
      "words": [
        "лечение",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-188",
    "title": "Грань · Лечение, Регенерация, 1",
    "description": "Заменяет сторону на \"Лечение, Регенерация, 1\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Регенерация, 1",
      "words": [
        "лечение",
        "регенерация"
      ]
    }
  },
  {
    "id": "artifact-v4-191",
    "title": "Грань · Уворот, 2",
    "description": "Заменяет сторону на \"Уворот, 2\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 2,
      "label": "Уворот, 2",
      "words": [
        "уворот"
      ]
    }
  },
  {
    "id": "artifact-v4-201",
    "title": "Грань · Мана, Издыхание, 3",
    "description": "Заменяет сторону на \"Мана, Издыхание, 3\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Издыхание, 3",
      "words": [
        "мана",
        "издыхание"
      ]
    }
  },
  {
    "id": "artifact-v4-203",
    "title": "Грань · Мана, Скорбь, 3",
    "description": "Заменяет сторону на \"Мана, Скорбь, 3\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Скорбь, 3",
      "words": [
        "мана",
        "скорбь"
      ]
    }
  },
  {
    "id": "artifact-v4-206",
    "title": "Грань · Удар, Энергия, 3",
    "description": "Заменяет сторону на \"Удар, Энергия, 3\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Энергия, 3",
      "words": [
        "удар",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-207",
    "title": "Грань · Щит, Энергия, 3",
    "description": "Заменяет сторону на \"Щит, Энергия, 3\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Энергия, 3",
      "words": [
        "щит",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-230",
    "title": "Грань · Удар, Упреждение, 3",
    "description": "Заменяет сторону на \"Удар, Упреждение, 3\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Упреждение, 3",
      "words": [
        "удар",
        "упреждение"
      ]
    }
  },
  {
    "id": "artifact-v4-239",
    "title": "Грань · СамоЩит, 8",
    "description": "Заменяет сторону на \"СамоЩит, 8\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 8,
      "label": "СамоЩит, 8",
      "words": [
        "самощит"
      ]
    }
  },
  {
    "id": "artifact-v4-240",
    "title": "Грань · Удар, Оглушение, 4",
    "description": "Заменяет сторону на \"Удар, Оглушение, 4\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Оглушение, 4",
      "words": [
        "удар",
        "оглушение"
      ]
    }
  },
  {
    "id": "artifact-v4-241",
    "title": "Грань · Удар, СамоЩит, Сталь, 2",
    "description": "Заменяет сторону на \"Удар, СамоЩит, Сталь, 2\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, СамоЩит, Сталь, 2",
      "words": [
        "удар",
        "самощит",
        "сталь"
      ]
    }
  },
  {
    "id": "artifact-v4-242",
    "title": "Грань · Удар, Тяжесть, 7",
    "description": "Заменяет сторону на \"Удар, Тяжесть, 7\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 7,
      "label": "Удар, Тяжесть, 7",
      "words": [
        "удар",
        "тяжесть"
      ]
    }
  },
  {
    "id": "artifact-v4-245",
    "title": "Грань · Щит, Милость, 4",
    "description": "Заменяет сторону на \"Щит, Милость, 4\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 4,
      "label": "Щит, Милость, 4",
      "words": [
        "щит",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-246",
    "title": "Грань · Щит, Сталь, 3",
    "description": "Заменяет сторону на \"Щит, Сталь, 3\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Сталь, 3",
      "words": [
        "щит",
        "сталь"
      ]
    }
  },
  {
    "id": "artifact-v4-255",
    "title": "Грань · Лечение, Все герои, 2",
    "description": "Заменяет сторону на \"Лечение, Все герои, 2\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Все герои, 2",
      "words": [
        "лечение",
        "все герои"
      ]
    }
  },
  {
    "id": "artifact-v4-260",
    "title": "Грань · Лечение, Регенерация, 2",
    "description": "Заменяет сторону на \"Лечение, Регенерация, 2\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Регенерация, 2",
      "words": [
        "лечение",
        "регенерация"
      ]
    }
  },
  {
    "id": "artifact-v4-273",
    "title": "Грань · Мана, Энергия, 3",
    "description": "Заменяет сторону на \"Мана, Энергия, 3\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Энергия, 3",
      "words": [
        "мана",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-274",
    "title": "Грань · Удар, Дальность, Энергия, 2",
    "description": "Заменяет сторону на \"Удар, Дальность, Энергия, 2\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Дальность, Энергия, 2",
      "words": [
        "удар",
        "дальность",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-276",
    "title": "Грань · Щит, Дальность, Энергия, 3",
    "description": "Заменяет сторону на \"Щит, Дальность, Энергия, 3\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Дальность, Энергия, 3",
      "words": [
        "щит",
        "дальность",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-294",
    "title": "Грань · Удар, Издыхание, Милость, 3",
    "description": "Заменяет сторону на \"Удар, Издыхание, Милость, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Издыхание, Милость, 3",
      "words": [
        "удар",
        "издыхание",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-295",
    "title": "Грань · Удар, Кровожадность, 3",
    "description": "Заменяет сторону на \"Удар, Кровожадность, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Кровожадность, 3",
      "words": [
        "удар",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-299",
    "title": "Грань · Удар, Упреждение, Сталь, 3",
    "description": "Заменяет сторону на \"Удар, Упреждение, Сталь, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Упреждение, Сталь, 3",
      "words": [
        "удар",
        "упреждение",
        "сталь"
      ]
    }
  },
  {
    "id": "artifact-v4-307",
    "title": "Грань · Лечение, Щит, Все герои, Скорбь, 1",
    "description": "Заменяет сторону на \"Лечение, Щит, Все герои, Скорбь, 1\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Лечение, Щит, Все герои, Скорбь, 1",
      "words": [
        "лечение",
        "щит",
        "все герои",
        "скорбь"
      ]
    }
  },
  {
    "id": "artifact-v4-310",
    "title": "Грань · Удар, Оглушение, 6",
    "description": "Заменяет сторону на \"Удар, Оглушение, 6\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 6,
      "label": "Удар, Оглушение, 6",
      "words": [
        "удар",
        "оглушение"
      ]
    }
  },
  {
    "id": "artifact-v4-313",
    "title": "Грань · Щит, Все герои, 2",
    "description": "Заменяет сторону на \"Щит, Все герои, 2\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Все герои, 2",
      "words": [
        "щит",
        "все герои"
      ]
    }
  },
  {
    "id": "artifact-v4-314",
    "title": "Грань · Щит, Кровожадность, 3",
    "description": "Заменяет сторону на \"Щит, Кровожадность, 3\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Кровожадность, 3",
      "words": [
        "щит",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-326",
    "title": "Грань · Лечение, Мана, Эго, 2",
    "description": "Заменяет сторону на \"Лечение, Мана, Эго, 2\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Мана, Эго, 2",
      "words": [
        "лечение",
        "мана",
        "эго"
      ]
    }
  },
  {
    "id": "artifact-v4-327",
    "title": "Грань · Лечение, Мана, Энергия, 1",
    "description": "Заменяет сторону на \"Лечение, Мана, Энергия, 1\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Мана, Энергия, 1",
      "words": [
        "лечение",
        "мана",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-331",
    "title": "Грань · Лечение, Усиление, 2",
    "description": "Заменяет сторону на \"Лечение, Усиление, 2\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Усиление, 2",
      "words": [
        "лечение",
        "усиление"
      ]
    }
  },
  {
    "id": "artifact-v4-332",
    "title": "Грань · Лечение, Щит, Милость, 4",
    "description": "Заменяет сторону на \"Лечение, Щит, Милость, 4\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 4,
      "label": "Лечение, Щит, Милость, 4",
      "words": [
        "лечение",
        "щит",
        "милость"
      ]
    }
  },
  {
    "id": "artifact-v4-341",
    "title": "Грань · Мана, Кровожадность, 2",
    "description": "Заменяет сторону на \"Мана, Кровожадность, 2\"",
    "group": "Маг",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 2,
      "label": "Мана, Кровожадность, 2",
      "words": [
        "мана",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-078",
    "title": "Грань · Казнь, 3",
    "description": "Заменяет сторону на \"Казнь, 3\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Казнь, 3",
      "words": [
        "казнь"
      ]
    }
  },
  {
    "id": "artifact-v4-113",
    "title": "Грань · Лечение, Жир, 2",
    "description": "Заменяет сторону на \"Лечение, Жир, 2\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Жир, 2",
      "words": [
        "лечение",
        "жир"
      ]
    }
  },
  {
    "id": "artifact-v4-148",
    "title": "Грань · Казнь, 4",
    "description": "Заменяет сторону на \"Казнь, 4\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Казнь, 4",
      "words": [
        "казнь"
      ]
    }
  },
  {
    "id": "artifact-v4-150",
    "title": "Грань · Удар, Все монстры, 1",
    "description": "Заменяет сторону на \"Удар, Все монстры, 1\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Все монстры, 1",
      "words": [
        "удар",
        "все монстры"
      ]
    }
  },
  {
    "id": "artifact-v4-182",
    "title": "Грань · Лечение, Жир, 3",
    "description": "Заменяет сторону на \"Лечение, Жир, 3\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Жир, 3",
      "words": [
        "лечение",
        "жир"
      ]
    }
  },
  {
    "id": "artifact-v4-219",
    "title": "Грань · Казнь, Дальность, 4",
    "description": "Заменяет сторону на \"Казнь, Дальность, 4\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Казнь, Дальность, 4",
      "words": [
        "казнь",
        "дальность"
      ]
    }
  },
  {
    "id": "artifact-v4-254",
    "title": "Грань · Лечение, Жир, 4",
    "description": "Заменяет сторону на \"Лечение, Жир, 4\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 4,
      "label": "Лечение, Жир, 4",
      "words": [
        "лечение",
        "жир"
      ]
    }
  },
  {
    "id": "artifact-v4-292",
    "title": "Грань · Удар, Все монстры, 2",
    "description": "Заменяет сторону на \"Удар, Все монстры, 2\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Все монстры, 2",
      "words": [
        "удар",
        "все монстры"
      ]
    }
  },
  {
    "id": "artifact-v4-293",
    "title": "Грань · Удар, Дальность, Казнь, 4",
    "description": "Заменяет сторону на \"Удар, Дальность, Казнь, 4\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Дальность, Казнь, 4",
      "words": [
        "удар",
        "дальность",
        "казнь"
      ]
    }
  },
  {
    "id": "artifact-v4-306",
    "title": "Грань · Бессмертие",
    "description": "Заменяет сторону на \"Бессмертие\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 0,
      "label": "Бессмертие",
      "words": [
        "бессмертие"
      ]
    }
  },
  {
    "id": "artifact-v4-308",
    "title": "Грань · Лечение, Щит, Очищение, Эго, 2",
    "description": "Заменяет сторону на \"Лечение, Щит, Очищение, Эго, 2\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Лечение, Щит, Очищение, Эго, 2",
      "words": [
        "лечение",
        "щит",
        "очищение",
        "эго"
      ]
    }
  },
  {
    "id": "artifact-v4-309",
    "title": "Грань · СамоЛечение, СамоЩит, Жир, 5",
    "description": "Заменяет сторону на \"СамоЛечение, СамоЩит, Жир, 5\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 5,
      "label": "СамоЛечение, СамоЩит, Жир, 5",
      "words": [
        "самолечение",
        "самощит",
        "жир"
      ]
    }
  },
  {
    "id": "artifact-v4-311",
    "title": "Грань · Удар, Тяжесть, Разброс, 4",
    "description": "Заменяет сторону на \"Удар, Тяжесть, Разброс, 4\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Тяжесть, Разброс, 4",
      "words": [
        "удар",
        "тяжесть",
        "разброс"
      ]
    }
  },
  {
    "id": "artifact-v4-316",
    "title": "Грань · Щит, Разброс, Усиление, 1",
    "description": "Заменяет сторону на \"Щит, Разброс, Усиление, 1\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Разброс, Усиление, 1",
      "words": [
        "щит",
        "разброс",
        "усиление"
      ]
    }
  },
  {
    "id": "artifact-v4-324",
    "title": "Грань · Воскрешение, 1",
    "description": "Заменяет сторону на \"Воскрешение, 1\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 1,
      "label": "Воскрешение, 1",
      "words": [
        "воскрешение"
      ]
    }
  },
  {
    "id": "artifact-v4-325",
    "title": "Грань · Лечение, Жир, Кровожадность, 2",
    "description": "Заменяет сторону на \"Лечение, Жир, Кровожадность, 2\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Жир, Кровожадность, 2",
      "words": [
        "лечение",
        "жир",
        "кровожадность"
      ]
    }
  },
  {
    "id": "artifact-v4-343",
    "title": "Грань · Удар, Дальность, Энергия, Казнь, 3",
    "description": "Заменяет сторону на \"Удар, Дальность, Энергия, Казнь, 3\"",
    "group": "Маг",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Дальность, Энергия, Казнь, 3",
      "words": [
        "удар",
        "дальность",
        "энергия",
        "казнь"
      ]
    }
  },
  {
    "id": "artifact-v4-344",
    "title": "Грань · Удар, Разброс, Энергия, 2",
    "description": "Заменяет сторону на \"Удар, Разброс, Энергия, 2\"",
    "group": "Маг",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Разброс, Энергия, 2",
      "words": [
        "удар",
        "разброс",
        "энергия"
      ]
    }
  },
  {
    "id": "artifact-v4-022",
    "title": "Грань · Удар, Финт, 1",
    "description": "Заменяет сторону на \"Удар, Финт, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Финт, 1",
      "words": [
        "удар",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-036",
    "title": "Грань · Щит, Финт, 1",
    "description": "Заменяет сторону на \"Щит, Финт, 1\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Финт, 1",
      "words": [
        "щит",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-048",
    "title": "Грань · Лечение, Финт, 1",
    "description": "Заменяет сторону на \"Лечение, Финт, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Финт, 1",
      "words": [
        "лечение",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-065",
    "title": "Грань · Мана, Финт, 1",
    "description": "Заменяет сторону на \"Мана, Финт, 1\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 1,
      "label": "Мана, Финт, 1",
      "words": [
        "мана",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-081",
    "title": "Грань · Удар, Буйство, 2",
    "description": "Заменяет сторону на \"Удар, Буйство, 2\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Буйство, 2",
      "words": [
        "удар",
        "буйство"
      ]
    }
  },
  {
    "id": "artifact-v4-084",
    "title": "Грань · Удар, Дальность, Перезарядка, 3",
    "description": "Заменяет сторону на \"Удар, Дальность, Перезарядка, 3\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Дальность, Перезарядка, 3",
      "words": [
        "удар",
        "дальность",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-085",
    "title": "Грань · Удар, Дальность, Финт, 1",
    "description": "Заменяет сторону на \"Удар, Дальность, Финт, 1\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Дальность, Финт, 1",
      "words": [
        "удар",
        "дальность",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-152",
    "title": "Грань · Удар, Дальность, Перезарядка, 4",
    "description": "Заменяет сторону на \"Удар, Дальность, Перезарядка, 4\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Дальность, Перезарядка, 4",
      "words": [
        "удар",
        "дальность",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-161",
    "title": "Грань · Удар, Финт, 2",
    "description": "Заменяет сторону на \"Удар, Финт, 2\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Финт, 2",
      "words": [
        "удар",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-175",
    "title": "Грань · Щит, Финт, 2",
    "description": "Заменяет сторону на \"Щит, Финт, 2\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Финт, 2",
      "words": [
        "щит",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-190",
    "title": "Грань · Лечение, Финт, 2",
    "description": "Заменяет сторону на \"Лечение, Финт, 2\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Финт, 2",
      "words": [
        "лечение",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-204",
    "title": "Грань · Мана, Финт, 2",
    "description": "Заменяет сторону на \"Мана, Финт, 2\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 2,
      "label": "Мана, Финт, 2",
      "words": [
        "мана",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-221",
    "title": "Грань · Удар, Буйство, 3",
    "description": "Заменяет сторону на \"Удар, Буйство, 3\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Буйство, 3",
      "words": [
        "удар",
        "буйство"
      ]
    }
  },
  {
    "id": "artifact-v4-222",
    "title": "Грань · Удар, Все монстры, Буйство, 1",
    "description": "Заменяет сторону на \"Удар, Все монстры, Буйство, 1\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Все монстры, Буйство, 1",
      "words": [
        "удар",
        "все монстры",
        "буйство"
      ]
    }
  },
  {
    "id": "artifact-v4-224",
    "title": "Грань · Удар, Дальность, Перезарядка, 5",
    "description": "Заменяет сторону на \"Удар, Дальность, Перезарядка, 5\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 5,
      "label": "Удар, Дальность, Перезарядка, 5",
      "words": [
        "удар",
        "дальность",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-226",
    "title": "Грань · Удар, Дальность, Финт, 2",
    "description": "Заменяет сторону на \"Удар, Дальность, Финт, 2\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Дальность, Финт, 2",
      "words": [
        "удар",
        "дальность",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-231",
    "title": "Грань · Удар, Финт, 3",
    "description": "Заменяет сторону на \"Удар, Финт, 3\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Финт, 3",
      "words": [
        "удар",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-247",
    "title": "Грань · Щит, Финт, 3",
    "description": "Заменяет сторону на \"Щит, Финт, 3\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Финт, 3",
      "words": [
        "щит",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-259",
    "title": "Грань · Лечение, Перезарядка, 7",
    "description": "Заменяет сторону на \"Лечение, Перезарядка, 7\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 7,
      "label": "Лечение, Перезарядка, 7",
      "words": [
        "лечение",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-261",
    "title": "Грань · Лечение, Финт, 3",
    "description": "Заменяет сторону на \"Лечение, Финт, 3\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Финт, 3",
      "words": [
        "лечение",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-270",
    "title": "Грань · Мана, Перезарядка, 6",
    "description": "Заменяет сторону на \"Мана, Перезарядка, 6\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 6,
      "label": "Мана, Перезарядка, 6",
      "words": [
        "мана",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-272",
    "title": "Грань · Мана, Финт, 3",
    "description": "Заменяет сторону на \"Мана, Финт, 3\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Финт, 3",
      "words": [
        "мана",
        "финт"
      ]
    }
  },
  {
    "id": "artifact-v4-291",
    "title": "Грань · Удар, Буйство, Скорбь, 4",
    "description": "Заменяет сторону на \"Удар, Буйство, Скорбь, 4\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Буйство, Скорбь, 4",
      "words": [
        "удар",
        "буйство",
        "скорбь"
      ]
    }
  },
  {
    "id": "artifact-v4-300",
    "title": "Грань · Удар, Финт, Рост, 3",
    "description": "Заменяет сторону на \"Удар, Финт, Рост, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Финт, Рост, 3",
      "words": [
        "удар",
        "финт",
        "рост"
      ]
    }
  },
  {
    "id": "artifact-v4-301",
    "title": "Грань · Удар, Финт, Яд, Слабость, 1",
    "description": "Заменяет сторону на \"Удар, Финт, Яд, Слабость, 1\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Финт, Яд, Слабость, 1",
      "words": [
        "удар",
        "финт",
        "яд",
        "слабость"
      ]
    }
  },
  {
    "id": "artifact-v4-312",
    "title": "Грань · Удар, Энергия, Перезарядка, 7",
    "description": "Заменяет сторону на \"Удар, Энергия, Перезарядка, 7\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 7,
      "label": "Удар, Энергия, Перезарядка, 7",
      "words": [
        "удар",
        "энергия",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-328",
    "title": "Грань · Лечение, Перезарядка, 10",
    "description": "Заменяет сторону на \"Лечение, Перезарядка, 10\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 10,
      "label": "Лечение, Перезарядка, 10",
      "words": [
        "лечение",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-342",
    "title": "Грань · Мана, Перезарядка, 8",
    "description": "Заменяет сторону на \"Мана, Перезарядка, 8\"",
    "group": "Маг",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 8,
      "label": "Мана, Перезарядка, 8",
      "words": [
        "мана",
        "перезарядка"
      ]
    }
  },
  {
    "id": "artifact-v4-349",
    "title": "Грань · Усиление, Финт, 1",
    "description": "Заменяет сторону на \"Усиление, Финт, 1\"",
    "group": "Унив",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 1,
      "label": "Усиление, Финт, 1",
      "words": [
        "усиление",
        "финт"
      ]
    }
  }
] as ArtifactCard[];
export const ARTIFACTS_D: readonly ArtifactCard[] = [
{
    "id": "artifact-v4-013",
    "title": "Грань · Удар, 5 (сброс при гибели)",
    "description": "Заменяет сторону на \"Удар, 5\". Сбросьте артефакт, если вас убили",
    "tier": 1,
    "group": "Воин",
    "kind": "face",
    "face": {
      "kind": "strike",
      "label": "Удар, 5",
      "value": 5
    }
  },
  {
    "id": "artifact-v4-052",
    "title": "Реликвия · Когда вы применяете \"Лечение\", то за каждую избыточную единицу \"Лечения\" можете применить \"Удар, 1\"",
    "description": "Когда вы применяете \"Лечение\", то за каждую избыточную единицу \"Лечения\" можете применить \"Удар, 1\"",
    "tier": 1,
    "group": "Леч",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-122",
    "title": "Реликвия · Когда вы применяете \"Лечение\", то за каждую избыточную единицу \"Лечения\" можете применить \"Мана, 1\"",
    "description": "Когда вы применяете \"Лечение\", то за каждую избыточную единицу \"Лечения\" можете применить \"Мана, 1\"",
    "tier": 2,
    "group": "Леч",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-139",
    "title": "Реликвия · Можете бросить кубик в 3 раз, но вы обязаны воспользоваться выпавшим эффектом",
    "description": "Можете бросить кубик в 3 раз, но вы обязаны воспользоваться выпавшим эффектом",
    "tier": 2,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-146",
    "title": "Расходуемый · Можете применить \"СамоОчищение, 20\" в свой ход. Затем сбросьте этот артефакт.",
    "description": "Можете применить \"СамоОчищение, 20\" в свой ход. Затем сбросьте этот артефакт.",
    "tier": 2,
    "group": "Унив",
    "kind": "consumable",
    "amount": 20
  },
  {
    "id": "artifact-v4-213",
    "title": "Расходуемый · Можете вместо броска кубика, выбрать нужную сторону кубика в свой ход. Затем сбросьте этот артефакт",
    "description": "Можете вместо броска кубика, выбрать нужную сторону кубика в свой ход. Затем сбросьте этот артефакт",
    "tier": 3,
    "group": "Унив",
    "kind": "consumable"
  },
  {
    "id": "artifact-v4-215",
    "title": "Реликвия · Примените \"Лечение, 2\" в каждый момент игры, когда у вас ровно 2 единицы здоровья",
    "description": "Примените \"Лечение, 2\" в каждый момент игры, когда у вас ровно 2 единицы здоровья",
    "tier": 3,
    "group": "Унив",
    "kind": "relic",
    "amount": 2
  },
  {
    "id": "artifact-v4-284",
    "title": "Расходуемый · Можете применить \"Оглушение\" в свой ход, вне зависимости от кол-ва здоровья. Затем сбросьте этот артефакт",
    "description": "Можете применить \"Оглушение\" в свой ход, вне зависимости от кол-ва здоровья. Затем сбросьте этот артефакт",
    "tier": 4,
    "group": "Унив",
    "kind": "consumable"
  },
  {
    "id": "artifact-v4-285",
    "title": "Расходуемый · Можете применить \"СамоБессмертие\" в любой момент. Затем сбросьте этот артефакт",
    "description": "Можете применить \"СамоБессмертие\" в любой момент. Затем сбросьте этот артефакт",
    "tier": 4,
    "group": "Унив",
    "kind": "consumable"
  },
  {
    "id": "artifact-v4-348",
    "title": "Реликвия · Если вы погибаете, то примените \"СамоВоскрешение, 1\". Затем сбросьте этот артефакт",
    "description": "Если вы погибаете, то примените \"СамоВоскрешение, 1\". Затем сбросьте этот артефакт",
    "tier": 5,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-353",
    "title": "Расходуемый · Можете применить \"Воскрешение, 1\" в свой ход. Затем сбросьте этот артефакт",
    "description": "Можете применить \"Воскрешение, 1\" в свой ход. Затем сбросьте этот артефакт",
    "tier": 5,
    "group": "Унив",
    "kind": "consumable",
    "amount": 1
  },
  {
    "id": "artifact-v4-011",
    "title": "Реликвия · Добавляет всем сторонам \"Буйство, Боль\"",
    "description": "Добавляет всем сторонам \"Буйство, Боль\"",
    "tier": 1,
    "group": "Воин",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-026",
    "title": "Реликвия · Даёт вам иммунитет к \"Тяжести\"",
    "description": "Даёт вам иммунитет к \"Тяжести\"",
    "tier": 1,
    "group": "Защ",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-037",
    "title": "Реликвия · Примените \"Удар, 1\" в ответ по каждому, кто вас атакует",
    "description": "Примените \"Удар, 1\" в ответ по каждому, кто вас атакует",
    "tier": 1,
    "group": "Защ",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-040",
    "title": "Реликвия · Даёт вам \"Мана, 2\" за каждого погибшего героя",
    "description": "Даёт вам \"Мана, 2\" за каждого погибшего героя",
    "tier": 1,
    "group": "Леч",
    "kind": "relic",
    "amount": 2
  },
  {
    "id": "artifact-v4-056",
    "title": "Реликвия · Даёт вам \"Лечение, 1\" в конце вашего хода за каждую избыточную единицу \"Маны\"",
    "description": "Даёт вам \"Лечение, 1\" в конце вашего хода за каждую избыточную единицу \"Маны\" ",
    "tier": 1,
    "group": "Маг",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-057",
    "title": "Реликвия · Даёт вам \"Мана, 1\" в начале каждого вашего хода. -2 к максимальному запасу маны",
    "description": "Даёт вам \"Мана, 1\" в начале каждого вашего хода. -2 к максимальному запасу маны",
    "tier": 1,
    "group": "Маг",
    "kind": "relic",
    "amount": 1,
    "secondaryAmount": 2
  },
  {
    "id": "artifact-v4-058",
    "title": "Реликвия · Даёт вам \"Мана, 1\", если у вас нет маны в начале вашего хода",
    "description": "Даёт вам \"Мана, 1\", если у вас нет маны в начале вашего хода",
    "tier": 1,
    "group": "Маг",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-069",
    "title": "Реликвия · Даёт вам 2 пустые единицы здоровья. Применение \"Лечения\" по вам лечит вас дополнительно на 2 единицы здоровья",
    "description": "Даёт вам 2 пустые единицы здоровья. Применение \"Лечения\" по вам лечит вас дополнительно на 2 единицы здоровья ",
    "tier": 1,
    "group": "Унив",
    "kind": "relic",
    "amount": 2,
    "secondaryAmount": 2
  },
  {
    "id": "artifact-v4-071",
    "title": "Реликвия · Даёт вам иммунитет к \"Перезарядке\"",
    "description": "Даёт вам иммунитет к \"Перезарядке\"",
    "tier": 1,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-072",
    "title": "Реликвия · Даёт вам иммунитет к \"Яду\"",
    "description": "Даёт вам иммунитет к \"Яду\"",
    "tier": 1,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-073",
    "title": "Реликвия · Добавляет всем сторонам +1 к значению стороны, но бросок кубика -1",
    "description": "Добавляет всем сторонам +1 к значению стороны, но бросок кубика -1",
    "tier": 1,
    "group": "Унив",
    "kind": "relic",
    "amount": 1,
    "secondaryAmount": 1
  },
  {
    "id": "artifact-v4-075",
    "title": "Реликвия · Между локациями всегда восстанавливайте полное здоровье",
    "description": "Между локациями всегда восстанавливайте полное здоровье",
    "tier": 1,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-077",
    "title": "Расходуемый · Можете восстановить себе 5 единиц маны в свой ход. Затем сбросьте этот артефакт",
    "description": "Можете восстановить себе 5 единиц маны в свой ход. Затем сбросьте этот артефакт",
    "tier": 1,
    "group": "Унив",
    "kind": "consumable",
    "amount": 5
  },
  {
    "id": "artifact-v4-092",
    "title": "Расходуемый · Можете добавить \"Буйство\" всем сторонам на один ход. Эффект спадает в конце вашего хода. Затем сбросьте этот артефакт",
    "description": "Можете добавить \"Буйство\" всем сторонам на один ход. Эффект спадает в конце вашего хода. Затем сбросьте этот артефакт",
    "tier": 2,
    "group": "Воин",
    "kind": "consumable"
  },
  {
    "id": "artifact-v4-095",
    "title": "Реликвия · Даёт вам \"Щит, 1\" в начале каждого вашего хода",
    "description": "Даёт вам \"Щит, 1\" в начале каждого вашего хода",
    "tier": 2,
    "group": "Защ",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-138",
    "title": "Реликвия · Даёт вам 1 пустую единицу здоровья, после каждой потери здоровья от \"Удара\"",
    "description": "Даёт вам 1 пустую единицу здоровья, после каждой потери здоровья от \"Удара\"",
    "tier": 2,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-140",
    "title": "Реликвия · Добавляет всем сторонам \"Финт, Перезарядка\"",
    "description": "Добавляет всем сторонам \"Финт, Перезарядка\"",
    "tier": 2,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-141",
    "title": "Реликвия · Добавляет всем сторонам +1 к значению стороны за каждый \"Яд\" на вас.",
    "description": "Добавляет всем сторонам +1 к значению стороны за каждый \"Яд\" на вас.",
    "tier": 2,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-142",
    "title": "Реликвия · Добавляет всем сторонам +1 к значению стороны на 6 этаже",
    "description": "Добавляет всем сторонам +1 к значению стороны на 6 этаже",
    "tier": 2,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-144",
    "title": "Расходуемый · Можете добавить \"Самолечение\" всем сторонам на один ход. Эффект спадает в конце вашего хода. Затем сбросьте этот артефакт",
    "description": "Можете добавить \"Самолечение\" всем сторонам на один ход. Эффект спадает в конце вашего хода. Затем сбросьте этот артефакт",
    "tier": 2,
    "group": "Унив",
    "kind": "consumable"
  },
  {
    "id": "artifact-v4-147",
    "title": "Расходуемый · Можете применить \"СамоРегенерация, 1\" в свой ход. Затем сбросьте этот артефакт",
    "description": "Можете применить \"СамоРегенерация, 1\" в свой ход. Затем сбросьте этот артефакт",
    "tier": 2,
    "group": "Унив",
    "kind": "consumable",
    "amount": 1
  },
  {
    "id": "artifact-v4-176",
    "title": "Реликвия · Примените \"Удар, 2\" в ответ по каждому, кто вас атакует",
    "description": "Примените \"Удар, 2\" в ответ по каждому, кто вас атакует",
    "tier": 3,
    "group": "Защ",
    "kind": "relic",
    "amount": 2
  },
  {
    "id": "artifact-v4-177",
    "title": "Реликвия · Примените \"Удар, СамоЛечение, 1\" в ответ по каждому, кто вас атакует",
    "description": "Примените \"Удар, СамоЛечение, 1\" в ответ по каждому, кто вас атакует",
    "tier": 3,
    "group": "Защ",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-199",
    "title": "Реликвия · Даёт вам \"Мана, 1\" в начале каждого вашего хода.",
    "description": "Даёт вам \"Мана, 1\" в начале каждого вашего хода.",
    "tier": 3,
    "group": "Маг",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-208",
    "title": "Расходуемый · Можете применить \"Мана, Все герои, 2\" в свой ход. Затем сбросьте этот артефакт",
    "description": "Можете применить \"Мана, Все герои, 2\" в свой ход. Затем сбросьте этот артефакт",
    "tier": 3,
    "group": "Унив",
    "kind": "consumable",
    "amount": 2
  },
  {
    "id": "artifact-v4-210",
    "title": "Реликвия · Даёт вам иммунитет к \"Боли\"",
    "description": "Даёт вам иммунитет к \"Боли\"",
    "tier": 3,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-211",
    "title": "Реликвия · Даёт вам иммунитет к \"Гниению\"",
    "description": "Даёт вам иммунитет к \"Гниению\"",
    "tier": 3,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-212",
    "title": "Реликвия · Значения всех сторон =3 до конца игры",
    "description": "Значения всех сторон =3 до конца игры",
    "tier": 3,
    "group": "Унив",
    "kind": "relic",
    "amount": 3
  },
  {
    "id": "artifact-v4-214",
    "title": "Расходуемый · Можете применить \"СамоУсиление\" в свой ход. Эффект спадает в конце вашего хода. Затем сбросьте этот артефакт",
    "description": "Можете применить \"СамоУсиление\" в свой ход. Эффект спадает в конце вашего хода. Затем сбросьте этот артефакт",
    "tier": 3,
    "group": "Унив",
    "kind": "consumable",
    "amount": 1
  },
  {
    "id": "artifact-v4-216",
    "title": "Реликвия · Примените \"СамоЛечение, 4\" за каждого погибшего героя",
    "description": "Примените \"СамоЛечение, 4\" за каждого погибшего героя",
    "tier": 3,
    "group": "Унив",
    "kind": "relic",
    "amount": 4
  },
  {
    "id": "artifact-v4-217",
    "title": "Реликвия · Примените \"СамоУсиление, 1\" в начале вашего первого хода на этаже",
    "description": "Примените \"СамоУсиление, 1\" в начале вашего первого хода на этаже",
    "tier": 3,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-218",
    "title": "Реликвия · Добавляет всем сторонам с \"Ударом\" +1 к значению стороны",
    "description": "Добавляет всем сторонам с \"Ударом\" +1 к значению стороны",
    "tier": 4,
    "group": "Воин",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-235",
    "title": "Реликвия · Даёт вам \"Щит, 2\" в начале каждого вашего хода",
    "description": "Даёт вам \"Щит, 2\" в начале каждого вашего хода",
    "tier": 4,
    "group": "Защ",
    "kind": "relic",
    "amount": 2
  },
  {
    "id": "artifact-v4-236",
    "title": "Реликвия · Добавляет всем сторонам с \"Щитами\" - \"СамоЩит\"",
    "description": "Добавляет всем сторонам с \"Щитами\" - \"СамоЩит\"",
    "tier": 4,
    "group": "Защ",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-237",
    "title": "Реликвия · Добавляет всем сторонам с \"Щитами\" +1 к значению стороны",
    "description": "Добавляет всем сторонам с \"Щитами\" +1 к значению стороны",
    "tier": 4,
    "group": "Защ",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-251",
    "title": "Реликвия · Добавляет всем сторонам с \"Лечением\" - \"Разброс\"",
    "description": "Добавляет всем сторонам с \"Лечением\" - \"Разброс\"",
    "tier": 4,
    "group": "Леч",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-252",
    "title": "Реликвия · Добавляет всем сторонам с \"Лечением\" - \"СамоЛечение\"",
    "description": "Добавляет всем сторонам с \"Лечением\" - \"СамоЛечение\"",
    "tier": 4,
    "group": "Леч",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-253",
    "title": "Реликвия · Добавляет всем сторонам с \"Лечением\" +1 к значению стороны кубика",
    "description": "Добавляет всем сторонам с \"Лечением\" +1 к значению стороны кубика",
    "tier": 4,
    "group": "Леч",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-268",
    "title": "Реликвия · Даёт вам \"Мана, 1\" за каждого убитое вами существо",
    "description": "Даёт вам \"Мана, 1\" за каждого убитое вами существо",
    "tier": 4,
    "group": "Маг",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-280",
    "title": "Реликвия · Добавляет всем сторонам \"Дальность\"",
    "description": "Добавляет всем сторонам \"Дальность\"",
    "tier": 4,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-281",
    "title": "Реликвия · Добавляет всем сторонам \"Скорбь\"",
    "description": "Добавляет всем сторонам \"Скорбь\" ",
    "tier": 4,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-282",
    "title": "Реликвия · Добавляет всем сторонам +1 к значению стороны и \"Перезарядку\"",
    "description": "Добавляет всем сторонам +1 к значению стороны и \"Перезарядку\"",
    "tier": 4,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-286",
    "title": "Расходуемый · Можете применить \"СамоРегенерация, 2\" в свой ход. Затем сбросьте этот артефакт",
    "description": "Можете применить \"СамоРегенерация, 2\" в свой ход. Затем сбросьте этот артефакт",
    "tier": 4,
    "group": "Унив",
    "kind": "consumable",
    "amount": 2
  },
  {
    "id": "artifact-v4-287",
    "title": "Реликвия · х2 к значению всех сторон, если у вас полное здоровье",
    "description": "х2 к значению всех сторон, если у вас полное здоровье",
    "tier": 4,
    "group": "Унив",
    "kind": "relic",
    "amount": 2
  },
  {
    "id": "artifact-v4-288",
    "title": "Реликвия · Добавляет \"Слабость\" к сторонам с \"Ядом\" и \"Яд\" к сторонам со \"Слабостью\"",
    "description": "Добавляет \"Слабость\" к сторонам с \"Ядом\" и \"Яд\" к сторонам со \"Слабостью\"",
    "tier": 5,
    "group": "Воин",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-289",
    "title": "Реликвия · Добавляет всем сторонам с \"Ударом\" - \"Разброс\"",
    "description": "Добавляет всем сторонам с \"Ударом\" - \"Разброс\"",
    "tier": 5,
    "group": "Воин",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-290",
    "title": "Реликвия · Добавляет всем сторонам с \"Ударом\" - \"Самощит\"",
    "description": "Добавляет всем сторонам с \"Ударом\" - \"Самощит\"",
    "tier": 5,
    "group": "Воин",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-305",
    "title": "Реликвия · Добавляет всем сторонам с \"Щитами\" - \"Разброс\"",
    "description": "Добавляет всем сторонам с \"Щитами\" - \"Разброс\"",
    "tier": 5,
    "group": "Защ",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-317",
    "title": "Реликвия · Примените \"Удар, Яд, Слабость, 1\" в ответ по каждому, кто вас атакует",
    "description": "Примените \"Удар, Яд, Слабость, 1\" в ответ по каждому, кто вас атакует",
    "tier": 5,
    "group": "Защ",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-333",
    "title": "Реликвия · Добавляет всем сторонам с \"Маной\" +1 к значению стороны",
    "description": "Добавляет всем сторонам с \"Маной\" +1 к значению стороны",
    "tier": 5,
    "group": "Маг",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-339",
    "title": "Реликвия · Даёт вам \"Мана, 1\" за каждого погибшее существо на столе",
    "description": "Даёт вам \"Мана, 1\" за каждого погибшее существо на столе",
    "tier": 5,
    "group": "Маг",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-346",
    "title": "Реликвия · При применении вами стороны с \"Маной\", добавьте столько же маны живым соседним героям",
    "description": "При применении вами стороны с \"Маной\", добавьте столько же маны живым соседним героям",
    "tier": 5,
    "group": "Маг",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-350",
    "title": "Реликвия · Бросок кубика +1",
    "description": "Бросок кубика +1",
    "tier": 5,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-352",
    "title": "Реликвия · Изменяет значения сторон на 6-5-4-3-2-1 согласно граням кубика",
    "description": "Изменяет значения сторон на 6-5-4-3-2-1 согласно граням кубика",
    "tier": 5,
    "group": "Унив",
    "kind": "relic"
  },
  {
    "id": "artifact-v4-354",
    "title": "Расходуемый · Можете сходить ещё раз в ваш ход. Затем сбросьте этот артефакт",
    "description": "Можете сходить ещё раз в ваш ход. Затем сбросьте этот артефакт",
    "tier": 5,
    "group": "Унив",
    "kind": "consumable",
    "amount": 1
  },
  {
    "id": "artifact-v4-355",
    "title": "Реликвия · Примените \"Лечение, Все герои, 1\" в начале каждого вашего хода",
    "description": "Примените \"Лечение, Все герои, 1\" в начале каждого вашего хода",
    "tier": 5,
    "group": "Унив",
    "kind": "relic",
    "amount": 1
  },
  {
    "id": "artifact-v4-357",
    "title": "Реликвия · х2 к значению всех сторон, если у вас осталось не больше половины здоровья",
    "description": "х2 к значению всех сторон, если у вас осталось не больше половины здоровья",
    "tier": 5,
    "group": "Унив",
    "kind": "relic",
    "amount": 2
  }
];
// Customer clarification after Artifacts E: B227 used the obsolete word «Добивание».
export const ARTIFACTS_F: readonly ArtifactCard[] = [
  {"id": "artifact-v4-145", "title": "Призыв монстра с 1 этажа", "description": "Можете призвать перед собой монстра с 1 этажа. Он будет принимать на себя урон по вам. А также бить выбранную вами цель в ваш ход.", "group": "Унив", "tier": 2, "kind": "consumable"},
  {"id": "artifact-v4-278", "title": "Призыв монстра с 3 этажа", "description": "Можете призвать перед собой монстра с 3 этажа. Он будет принимать на себя урон по вам. А также бить выбранную вами цель в ваш ход.", "group": "Унив", "tier": 4, "kind": "consumable"},

  {id:'artifact-v4-227',title:'Грань · Удар, Самолечение, Милость, 2',description:'Заменяет сторону на "Удар, СамоЛечение, Милость, 2"',group:'Воин',tier:4,kind:'face',face:{kind:'strike',value:2,label:'Удар, Самолечение, Милость, 2',words:['удар','самолечение','милость']}},
];

export const ARTIFACTS: readonly ArtifactCard[] = [
  {
    "id": "art-013",
    "title": "Грань · Удар, 2",
    "description": "Заменяет сторону на \"Удар, 2\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, 2"
    }
  },
  {
    "id": "art-015",
    "title": "Грань · Удар, Боль, 3",
    "description": "Заменяет сторону на \"Удар, Боль, 3\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Боль, 3"
    }
  },
  {
    "id": "art-017",
    "title": "Грань · Удар, Гниение, 3",
    "description": "Заменяет сторону на \"Удар, Гниение, 3\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Гниение, 3"
    }
  },
  {
    "id": "art-020",
    "title": "Грань · Удар, СамоЩит, 1",
    "description": "Заменяет сторону на \"Удар, СамоЩит, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, СамоЩит, 1"
    }
  },
  {
    "id": "art-021",
    "title": "Грань · Удар, Слабость, 1",
    "description": "Заменяет сторону на \"Удар, Слабость, 1\"",
    "group": "Воин",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Слабость, 1"
    }
  },
  {
    "id": "art-025",
    "title": "Грань · Удар, 3",
    "description": "Заменяет сторону на \"Удар, 3\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, 3"
    }
  },
  {
    "id": "art-026",
    "title": "Грань · Удар, Боль, 4",
    "description": "Заменяет сторону на \"Удар, Боль, 4\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Боль, 4"
    }
  },
  {
    "id": "art-028",
    "title": "Грань · Удар, Гниение, 4",
    "description": "Заменяет сторону на \"Удар, Гниение, 4\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Гниение, 4"
    }
  },
  {
    "id": "art-029",
    "title": "Грань · Удар, Дальность, 2",
    "description": "Заменяет сторону на \"Удар, Дальность, 2\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Дальность, 2"
    }
  },
  {
    "id": "art-035",
    "title": "Грань · Удар, Разброс, 1",
    "description": "Заменяет сторону на \"Удар, Разброс, 1\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Разброс, 1"
    }
  },
  {
    "id": "art-036",
    "title": "Грань · Удар, Рост, 1",
    "description": "Заменяет сторону на \"Удар, Рост, 1\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Рост, 1"
    }
  },
  {
    "id": "art-037",
    "title": "Грань · Удар, Яд, 1",
    "description": "Заменяет сторону на \"Удар, Яд, 1\"",
    "group": "Воин",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Яд, 1"
    }
  },
  {
    "id": "art-040",
    "title": "Грань · Удар, 4",
    "description": "Заменяет сторону на \"Удар, 4\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, 4"
    }
  },
  {
    "id": "art-042",
    "title": "Грань · Удар, Дальность, 3",
    "description": "Заменяет сторону на \"Удар, Дальность, 3\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Дальность, 3"
    }
  },
  {
    "id": "art-044",
    "title": "Грань · Удар, Дальность, Разброс, 1",
    "description": "Заменяет сторону на \"Удар, Дальность, Разброс, 1\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Дальность, Разброс, 1"
    }
  },
  {
    "id": "art-047",
    "title": "Грань · Удар, Разброс, 2",
    "description": "Заменяет сторону на \"Удар, Разброс, 2\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Разброс, 2"
    }
  },
  {
    "id": "art-048",
    "title": "Грань · Удар, Рост, 2",
    "description": "Заменяет сторону на \"Удар, Рост, 2\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Рост, 2"
    }
  },
  {
    "id": "art-049",
    "title": "Грань · Удар, СамоЩит, 2",
    "description": "Заменяет сторону на \"Удар, СамоЩит, 2\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, СамоЩит, 2"
    }
  },
  {
    "id": "art-050",
    "title": "Грань · Удар, Слабость, 2",
    "description": "Заменяет сторону на \"Удар, Слабость, 2\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Слабость, 2"
    }
  },
  {
    "id": "art-053",
    "title": "Грань · Удар, Яд, Слабость, 1",
    "description": "Заменяет сторону на \"Удар, Яд, Слабость, 1\"",
    "group": "Воин",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Яд, Слабость, 1"
    }
  },
  {
    "id": "art-056",
    "title": "Грань · Удар, 5",
    "description": "Заменяет сторону на \"Удар, 5\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 5,
      "label": "Удар, 5"
    }
  },
  {
    "id": "art-059",
    "title": "Грань · Удар, Дальность, 4",
    "description": "Заменяет сторону на \"Удар, Дальность, 4\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 4,
      "label": "Удар, Дальность, 4"
    }
  },
  {
    "id": "art-061",
    "title": "Грань · Удар, Дальность, Разброс, 2",
    "description": "Заменяет сторону на \"Удар, Дальность, Разброс, 2\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Дальность, Разброс, 2"
    }
  },
  {
    "id": "art-064",
    "title": "Грань · Удар, СамоЩит, 3",
    "description": "Заменяет сторону на \"Удар, СамоЩит, 3\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, СамоЩит, 3"
    }
  },
  {
    "id": "art-065",
    "title": "Грань · Удар, Слабость, 3",
    "description": "Заменяет сторону на \"Удар, Слабость, 3\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Слабость, 3"
    }
  },
  {
    "id": "art-068",
    "title": "Грань · Удар, Яд, 2",
    "description": "Заменяет сторону на \"Удар, Яд, 2\"",
    "group": "Воин",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Яд, 2"
    }
  },
  {
    "id": "art-077",
    "title": "Грань · Удар, Разброс, 3",
    "description": "Заменяет сторону на \"Удар, Разброс, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Разброс, 3"
    }
  },
  {
    "id": "art-078",
    "title": "Грань · Удар, СамоЛечение, СамоЩит, 3",
    "description": "Заменяет сторону на \"Удар, СамоЛечение, СамоЩит, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, СамоЛечение, СамоЩит, 3"
    }
  },
  {
    "id": "art-079",
    "title": "Грань · Удар, СамоУворот, 3",
    "description": "Заменяет сторону на \"Удар, СамоУворот, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, СамоУворот, 3"
    }
  },
  {
    "id": "art-083",
    "title": "Грань · Удар, Яд, 3",
    "description": "Заменяет сторону на \"Удар, Яд, 3\"",
    "group": "Воин",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Яд, 3"
    }
  },
  {
    "id": "art-088",
    "title": "Грань · Лечение, Щит, 1",
    "description": "Заменяет сторону на \"Лечение, Щит, 1\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Щит, 1"
    }
  },
  {
    "id": "art-092",
    "title": "Грань · Щит, 2",
    "description": "Заменяет сторону на \"Щит, 2\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, 2"
    }
  },
  {
    "id": "art-093",
    "title": "Грань · Щит, Боль, 3",
    "description": "Заменяет сторону на \"Щит, Боль, 3\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Боль, 3"
    }
  },
  {
    "id": "art-094",
    "title": "Грань · Щит, Гниение, 3",
    "description": "Заменяет сторону на \"Щит, Гниение, 3\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Гниение, 3"
    }
  },
  {
    "id": "art-096",
    "title": "Грань · Щит, Мана, 1",
    "description": "Заменяет сторону на \"Щит, Мана, 1\"",
    "group": "Защ",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Мана, 1"
    }
  },
  {
    "id": "art-104",
    "title": "Грань · Щит, 3",
    "description": "Заменяет сторону на \"Щит, 3\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, 3"
    }
  },
  {
    "id": "art-105",
    "title": "Грань · Щит, Гниение, 4",
    "description": "Заменяет сторону на \"Щит, Гниение, 4\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 4,
      "label": "Щит, Гниение, 4"
    }
  },
  {
    "id": "art-106",
    "title": "Грань · Щит, Дальность, 2",
    "description": "Заменяет сторону на \"Щит, Дальность, 2\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Дальность, 2"
    }
  },
  {
    "id": "art-109",
    "title": "Грань · Щит, Очищение, 2",
    "description": "Заменяет сторону на \"Щит, Очищение, 2\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Очищение, 2"
    }
  },
  {
    "id": "art-110",
    "title": "Грань · Щит, Разброс, 1",
    "description": "Заменяет сторону на \"Щит, Разброс, 1\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Разброс, 1"
    }
  },
  {
    "id": "art-111",
    "title": "Грань · Щит, Рост, 1",
    "description": "Заменяет сторону на \"Щит, Рост, 1\"",
    "group": "Защ",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 1,
      "label": "Щит, Рост, 1"
    }
  },
  {
    "id": "art-115",
    "title": "Грань · Лечение, Щит, 2",
    "description": "Заменяет сторону на \"Лечение, Щит, 2\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Щит, 2"
    }
  },
  {
    "id": "art-118",
    "title": "Грань · Щит, 4",
    "description": "Заменяет сторону на \"Щит, 4\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 4,
      "label": "Щит, 4"
    }
  },
  {
    "id": "art-120",
    "title": "Грань · Щит, Дальность, 3",
    "description": "Заменяет сторону на \"Щит, Дальность, 3\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Дальность, 3"
    }
  },
  {
    "id": "art-121",
    "title": "Грань · Щит, Мана, 2",
    "description": "Заменяет сторону на \"Щит, Мана, 2\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Мана, 2"
    }
  },
  {
    "id": "art-123",
    "title": "Грань · Щит, Очищение, 3",
    "description": "Заменяет сторону на \"Щит, Очищение, 3\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Очищение, 3"
    }
  },
  {
    "id": "art-124",
    "title": "Грань · Щит, Разброс, 2",
    "description": "Заменяет сторону на \"Щит, Разброс, 2\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Разброс, 2"
    }
  },
  {
    "id": "art-125",
    "title": "Грань · Щит, Рост, 2",
    "description": "Заменяет сторону на \"Щит, Рост, 2\"",
    "group": "Защ",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 2,
      "label": "Щит, Рост, 2"
    }
  },
  {
    "id": "art-134",
    "title": "Грань · Лечение, Щит, 3",
    "description": "Заменяет сторону на \"Лечение, Щит, 3\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Щит, 3"
    }
  },
  {
    "id": "art-139",
    "title": "Грань · Щит, Дальность, 4",
    "description": "Заменяет сторону на \"Щит, Дальность, 4\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 4,
      "label": "Щит, Дальность, 4"
    }
  },
  {
    "id": "art-140",
    "title": "Грань · Щит, Мана, 3",
    "description": "Заменяет сторону на \"Щит, Мана, 3\"",
    "group": "Защ",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Мана, 3"
    }
  },
  {
    "id": "art-156",
    "title": "Грань · Щит, Разброс, 3",
    "description": "Заменяет сторону на \"Щит, Разброс, 3\"",
    "group": "Защ",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "shield",
      "value": 3,
      "label": "Щит, Разброс, 3"
    }
  },
  {
    "id": "art-162",
    "title": "Грань · Лечение, 2",
    "description": "Заменяет сторону на \"Лечение, 2\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, 2"
    }
  },
  {
    "id": "art-164",
    "title": "Грань · Лечение, Гниение, 3",
    "description": "Заменяет сторону на \"Лечение, Гниение, 3\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Гниение, 3"
    }
  },
  {
    "id": "art-165",
    "title": "Грань · Лечение, Мана, 1",
    "description": "Заменяет сторону на \"Лечение, Мана, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Мана, 1"
    }
  },
  {
    "id": "art-166",
    "title": "Грань · Лечение, Очищение, 1",
    "description": "Заменяет сторону на \"Лечение, Очищение, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Очищение, 1"
    }
  },
  {
    "id": "art-167",
    "title": "Грань · Лечение, Разброс, 1",
    "description": "Заменяет сторону на \"Лечение, Разброс, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Разброс, 1"
    }
  },
  {
    "id": "art-170",
    "title": "Грань · Лечение, Яд, 1",
    "description": "Заменяет сторону на \"Лечение, Яд, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Яд, 1"
    }
  },
  {
    "id": "art-172",
    "title": "Грань · Удар, СамоЛечение, 1",
    "description": "Заменяет сторону на \"Удар, СамоЛечение, 1\"",
    "group": "Леч",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, СамоЛечение, 1"
    }
  },
  {
    "id": "art-178",
    "title": "Грань · Лечение, 3",
    "description": "Заменяет сторону на \"Лечение, 3\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, 3"
    }
  },
  {
    "id": "art-181",
    "title": "Грань · Лечение, Гниение, 4",
    "description": "Заменяет сторону на \"Лечение, Гниение, 4\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 4,
      "label": "Лечение, Гниение, 4"
    }
  },
  {
    "id": "art-182",
    "title": "Грань · Лечение, Дальность, 2",
    "description": "Заменяет сторону на \"Лечение, Дальность, 2\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Дальность, 2"
    }
  },
  {
    "id": "art-184",
    "title": "Грань · Лечение, Очищение, 2",
    "description": "Заменяет сторону на \"Лечение, Очищение, 2\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Очищение, 2"
    }
  },
  {
    "id": "art-185",
    "title": "Грань · Лечение, Рост, 1",
    "description": "Заменяет сторону на \"Лечение, Рост, 1\"",
    "group": "Леч",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 1,
      "label": "Лечение, Рост, 1"
    }
  },
  {
    "id": "art-192",
    "title": "Грань · Лечение, 4",
    "description": "Заменяет сторону на \"Лечение, 4\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 4,
      "label": "Лечение, 4"
    }
  },
  {
    "id": "art-194",
    "title": "Грань · Лечение, Дальность, 3",
    "description": "Заменяет сторону на \"Лечение, Дальность, 3\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Дальность, 3"
    }
  },
  {
    "id": "art-195",
    "title": "Грань · Лечение, Мана, 2",
    "description": "Заменяет сторону на \"Лечение, Мана, 2\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Мана, 2"
    }
  },
  {
    "id": "art-197",
    "title": "Грань · Лечение, Очищение, 3",
    "description": "Заменяет сторону на \"Лечение, Очищение, 3\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Очищение, 3"
    }
  },
  {
    "id": "art-198",
    "title": "Грань · Лечение, Разброс, 2",
    "description": "Заменяет сторону на \"Лечение, Разброс, 2\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Разброс, 2"
    }
  },
  {
    "id": "art-200",
    "title": "Грань · Лечение, Рост, 3",
    "description": "Заменяет сторону на \"Лечение, Рост, 3\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Рост, 3"
    }
  },
  {
    "id": "art-203",
    "title": "Грань · Удар, СамоЛечение, 2",
    "description": "Заменяет сторону на \"Удар, СамоЛечение, 2\"",
    "group": "Леч",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, СамоЛечение, 2"
    }
  },
  {
    "id": "art-212",
    "title": "Грань · Лечение, Дальность, 4",
    "description": "Заменяет сторону на \"Лечение, Дальность, 4\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 4,
      "label": "Лечение, Дальность, 4"
    }
  },
  {
    "id": "art-213",
    "title": "Грань · Лечение, Мана, 3",
    "description": "Заменяет сторону на \"Лечение, Мана, 3\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Мана, 3"
    }
  },
  {
    "id": "art-214",
    "title": "Грань · Лечение, Очищение, 4",
    "description": "Заменяет сторону на \"Лечение, Очищение, 4\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 4,
      "label": "Лечение, Очищение, 4"
    }
  },
  {
    "id": "art-218",
    "title": "Грань · Удар, СамоЛечение, 3",
    "description": "Заменяет сторону на \"Удар, СамоЛечение, 3\"",
    "group": "Леч",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, СамоЛечение, 3"
    }
  },
  {
    "id": "art-230",
    "title": "Грань · Лечение, Разброс, 3",
    "description": "Заменяет сторону на \"Лечение, Разброс, 3\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 3,
      "label": "Лечение, Разброс, 3"
    }
  },
  {
    "id": "art-231",
    "title": "Грань · Лечение, Разброс, Очищение, 2",
    "description": "Заменяет сторону на \"Лечение, Разброс, Очищение, 2\"",
    "group": "Леч",
    "tier": 5,
    "kind": "face",
    "face": {
      "kind": "heal",
      "value": 2,
      "label": "Лечение, Разброс, Очищение, 2"
    }
  },
  {
    "id": "art-241",
    "title": "Грань · Мана, 2",
    "description": "Заменяет сторону на \"Мана, 2\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 2,
      "label": "Мана, 2"
    }
  },
  {
    "id": "art-242",
    "title": "Грань · Мана, Боль, 3",
    "description": "Заменяет сторону на \"Мана, Боль, 3\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Боль, 3"
    }
  },
  {
    "id": "art-243",
    "title": "Грань · Мана, Гниение, 3",
    "description": "Заменяет сторону на \"Мана, Гниение, 3\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Гниение, 3"
    }
  },
  {
    "id": "art-248",
    "title": "Грань · Удар, Мана, 1",
    "description": "Заменяет сторону на \"Удар, Мана, 1\"",
    "group": "Маг",
    "tier": 1,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 1,
      "label": "Удар, Мана, 1"
    }
  },
  {
    "id": "art-255",
    "title": "Грань · Мана, 3",
    "description": "Заменяет сторону на \"Мана, 3\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, 3"
    }
  },
  {
    "id": "art-256",
    "title": "Грань · Мана, Боль, 4",
    "description": "Заменяет сторону на \"Мана, Боль, 4\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 4,
      "label": "Мана, Боль, 4"
    }
  },
  {
    "id": "art-257",
    "title": "Грань · Мана, Гниение, 4",
    "description": "Заменяет сторону на \"Мана, Гниение, 4\"",
    "group": "Маг",
    "tier": 2,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 4,
      "label": "Мана, Гниение, 4"
    }
  },
  {
    "id": "art-271",
    "title": "Грань · Мана, 4",
    "description": "Заменяет сторону на \"Мана, 4\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 4,
      "label": "Мана, 4"
    }
  },
  {
    "id": "art-273",
    "title": "Грань · Мана, Рост, 1",
    "description": "Заменяет сторону на \"Мана, Рост, 1\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 1,
      "label": "Мана, Рост, 1"
    }
  },
  {
    "id": "art-276",
    "title": "Грань · Удар, Мана, 2",
    "description": "Заменяет сторону на \"Удар, Мана, 2\"",
    "group": "Маг",
    "tier": 3,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, Мана, 2"
    }
  },
  {
    "id": "art-288",
    "title": "Грань · Мана, Рост, 3",
    "description": "Заменяет сторону на \"Мана, Рост, 3\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "mana",
      "value": 3,
      "label": "Мана, Рост, 3"
    }
  },
  {
    "id": "art-292",
    "title": "Грань · Удар, Мана, 3",
    "description": "Заменяет сторону на \"Удар, Мана, 3\"",
    "group": "Маг",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 3,
      "label": "Удар, Мана, 3"
    }
  },
  {
    "id": "art-309",
    "title": "Реликвия · Здоровье",
    "description": "Даёт вам 2 полных единиц здоровья",
    "group": "Унив",
    "tier": 1,
    "kind": "hp",
    "amount": 2
  },
  {
    "id": "art-311",
    "title": "Реликвия · Запас HP",
    "description": "Даёт вам 6 пустых единиц здоровья",
    "group": "Унив",
    "tier": 1,
    "kind": "maxhp",
    "amount": 6
  },
  {
    "id": "art-317",
    "title": "Реликвия · Целебный эликсир",
    "description": "Можете восстановить себе 5 единиц здоровья в свой ход. Затем сбросьте этот артефакт",
    "group": "Унив",
    "tier": 1,
    "kind": "consumable",
    "amount": 5
  },
  {
    "id": "art-330",
    "title": "Реликвия · Здоровье",
    "description": "Даёт вам 4 полных единиц здоровья",
    "group": "Унив",
    "tier": 3,
    "kind": "hp",
    "amount": 4
  },
  {
    "id": "art-340",
    "title": "Реликвия · Здоровье",
    "description": "Даёт вам 6 полных единиц здоровья",
    "group": "Унив",
    "tier": 4,
    "kind": "hp",
    "amount": 6
  },
  {
    "id": "art-344",
    "title": "Грань · Удар, СамоЛечение, СамоЩит, Мана, 2",
    "description": "Заменяет сторону на \"Удар, СамоЛечение, СамоЩит, Мана, 2\"",
    "group": "Унив",
    "tier": 4,
    "kind": "face",
    "face": {
      "kind": "strike",
      "value": 2,
      "label": "Удар, СамоЛечение, СамоЩит, Мана, 2"
    }
  },
  {
    "id": "art-352",
    "title": "Реликвия · Усиление кубика",
    "description": "Добавляет всем сторонам +1 к значению стороны",
    "group": "Унив",
    "tier": 5,
    "kind": "buffall",
    "amount": 1
  },
  {
    "id": "art-357",
    "title": "Реликвия · Удвоение грани",
    "description": "Умножает значение стороны х2",
    "group": "Унив",
    "tier": 5,
    "kind": "doubleface",
    "amount": 2
  },
  {
    "id": "artifact-v4-029",
    "description": "Заменяет сторону на \"СамоЩит 2; Насмешка, Дальность\"",
    "group": "Защ",
    "tier": 1,
    "title": "Грань · СамоЩит 2; Насмешка, Дальность",
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 2,
      "label": "СамоЩит 2; Насмешка, Дальность"
    }
  },
  {
    "id": "artifact-v4-059",
    "description": "Даёт вам 1 пустую единицу маны",
    "group": "Маг",
    "tier": 1,
    "title": "Реликвия · +1 макс. маны",
    "kind": "maxmana",
    "amount": 1
  },
  {
    "id": "artifact-v4-096",
    "description": "Заменяет сторону на \"СамоЩит 3; Насмешка, Дальность\"",
    "group": "Защ",
    "tier": 2,
    "title": "Грань · СамоЩит 3; Насмешка, Дальность",
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 3,
      "label": "СамоЩит 3; Насмешка, Дальность"
    }
  },
  {
    "id": "artifact-v4-128",
    "description": "Даёт вам 2 пустых единиц маны",
    "group": "Маг",
    "tier": 2,
    "title": "Реликвия · +2 макс. маны",
    "kind": "maxmana",
    "amount": 2
  },
  {
    "id": "artifact-v4-165",
    "description": "Заменяет сторону на \"СамоЩит, 4; Насмешка, Дальность\"",
    "group": "Защ",
    "tier": 3,
    "title": "Грань · СамоЩит 4; Насмешка, Дальность",
    "kind": "face",
    "face": {
      "kind": "special",
      "value": 4,
      "label": "СамоЩит 4; Насмешка, Дальность"
    }
  },
  {
    "id": "artifact-v4-269",
    "description": "Даёт вам 2 полных единицу здоровья и 2 пустых единиц маны",
    "group": "Маг",
    "tier": 4,
    "title": "Реликвия · +2 HP и +2 макс. маны",
    "kind": "hpmaxmana",
    "amount": 2,
    "manaAmount": 2
  },
  ...ARTIFACTS_C,
  ...ARTIFACTS_D,
  ...ARTIFACTS_F
] as ArtifactCard[];
