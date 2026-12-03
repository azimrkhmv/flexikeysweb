# FlexiKeys Brain Battle: build the C++ server, then copy only what it needs into a small image.
FROM debian:bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends g++ make && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY Makefile ./
COPY src ./src
COPY third_party ./third_party
RUN make

FROM debian:bookworm-slim
RUN useradd --system --create-home battle
WORKDIR /app
COPY --from=build /src/battle ./battle
COPY public ./public
COPY data ./data
# results/ is a Docker volume: the CSV of every match survives a restart.
RUN mkdir -p results && chown battle:battle results
USER battle
EXPOSE 8080
CMD ["./battle", "8080"]
