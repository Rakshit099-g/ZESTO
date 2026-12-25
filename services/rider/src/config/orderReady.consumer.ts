
import axios from "axios";
import { Rider } from "../model/Rider.js";
import { getChannel } from "./rabbitmq.js";

export const startOrderReadyConsumer = async () => {
    const channel = getChannel();

    // One unacknowledged message at a time
    await channel.prefetch(1);

    await channel.consume(
        process.env.ORDER_READY_QUEUE!,
        async (msg) => {
            if (!msg) return;

            try {
                const event = JSON.parse(
                    msg.content.toString()
                );

                if (event.type !== "ORDER_READY_FOR_RIDER") {
                    console.log("Ignoring event type:", event.type);
                    channel.ack(msg);
                    return;
                }

                const {
                    orderId,
                    restaurantId,
                    location
                } = event.data;

                console.log("Searching for rider near:", location);

                const riders = await Rider.find({
                    isAvailable: true,
                    isVerified: true,
                    location: {
                        $near: {
                            $geometry: location,
                            $maxDistance: 500
                        }
                    }
                });

                console.log("Found riders:", riders.length);

                if (riders.length === 0) {
                    console.log(
                        "No riders available for order:",
                        orderId
                    )
                    channel.ack(msg);
                    return;
                }

                for (const rider of riders) {
                    console.log("Notifying rider:",rider._id );

                    await axios.post(
                        `${process.env.REALTIME_SERVICE}/api/v1/internal/emit`,
                        {
                            // Verify whether Realtime expects
                            // rider.userId or rider._id.
                            userId: rider.userId,
                            event: "order:available",
                            payload: {
                                orderId,
                                restaurantId
                            }
                        },
                        {
                            headers: {
                                "x-internal-key":
                                    process.env.INTERNAL_SERVICE_KEY
                            }
                        }
                    );

                    console.log(
                        "Notified rider:",
                        rider._id
                    );
                }

                // All notifications completed successfully
                channel.ack(msg);

            } catch (err) {
                console.error("Error processing order ready event:",err);
                // Retry failed message
                channel.nack(msg, false, true);
            }
        }
    );
};
