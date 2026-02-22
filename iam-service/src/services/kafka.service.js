const { Kafka } = require('kafkajs');

class KafkaService {
    constructor() {
        const brokers = process.env.KAFKA_BROKERS ? process.env.KAFKA_BROKERS.split(',') : ['localhost:9092'];
        this.kafka = new Kafka({
            clientId: 'iam-service',
            brokers: brokers,
        });
        this.producer = this.kafka.producer();
        this.isConnected = false;
    }

    async connect() {
        if (this.isConnected) return;
        try {
            await this.producer.connect();
            this.isConnected = true;
            console.log('✅ Kafka Producer connected sequentially');
        } catch (error) {
            console.error('❌ Error connecting Kafka Producer:', error);
        }
    }

    async disconnect() {
        if (!this.isConnected) return;
        await this.producer.disconnect();
        this.isConnected = false;
    }

    async publishMessage(topic, message) {
        if (!this.isConnected) await this.connect();

        try {
            await this.producer.send({
                topic,
                messages: [
                    { value: JSON.stringify(message) },
                ],
            });
            console.log(`📤 Message sent to topic ${topic}`);
        } catch (error) {
            console.error(`❌ Failed to send message to topic ${topic}:`, error);
        }
    }
}

// Export a singleton instance
module.exports = new KafkaService();
