FROM nginx:alpine

# Copy custom configuration
# We will mount this in docker-compose for easier development, 
# but having a default COPY is good practice.
COPY nginx.conf /etc/nginx/nginx.conf

# Create directory for HLS segments
RUN mkdir -p /var/www/streaming/hls /var/www/streaming/thumbnails && \
    chown -R nginx:nginx /var/www/streaming

EXPOSE 8080
