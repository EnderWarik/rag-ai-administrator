export interface ILoadBalancerConfig {
    scaleUpThreshold: number;    // Количество сообщений для увеличения (по умолчанию 80)
    scaleDownThreshold: number;  // Количество сообщений для уменьшения (по умолчанию 20)

    // Лимиты инстансов
    minInstances: number;        // Минимальное количество consumer'ов
    maxInstances: number;        // Максимальное количество consumer'ов

    // Интервалы проверки
    checkInterval: number;       // Интервал проверки очереди в миллисекундах (по умолчанию 60000 - 1 минута)

    // Настройки RabbitMQ
    queueName: string;          // Имя очереди для мониторинга

    // Задержки
    scaleUpDelay: number;       // Задержка перед масштабированием вверх (мс)
    scaleDownDelay: number;     // Задержка перед масштабированием вниз (мс)

    // Статистика
    enableMetrics: boolean;     // Включить сбор метрик
}