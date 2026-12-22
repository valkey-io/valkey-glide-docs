# syntax=docker/dockerfile:1.7

ARG PYTHON_IMAGE=python:3.13-bookworm
ARG NODE_IMAGE=node:24-bookworm
ARG GO_IMAGE=golang:1.24-bookworm
ARG DOTNET_IMAGE=mcr.microsoft.com/dotnet/sdk:10.0-noble
ARG RUST_IMAGE=rust:1.91-bookworm

FROM ${PYTHON_IMAGE} AS python
FROM ${NODE_IMAGE} AS node
FROM ${GO_IMAGE} AS go
FROM ruby:3.3-bookworm AS ruby
FROM ${RUST_IMAGE} AS rust

FROM ${DOTNET_IMAGE}

ARG BUNDLER_VERSION=4.0.11
ARG PNPM_VERSION=10.28.2
ARG UV_VERSION=0.9.18

ENV DEBIAN_FRONTEND=noninteractive \
    DOTNET_ROOT=/usr/share/dotnet \
    RUSTUP_HOME=/usr/local/rustup \
    CARGO_HOME=/usr/local/cargo \
    GRADLE_USER_HOME=/root/.cache/gradle \
    NUGET_PACKAGES=/root/.cache/nuget \
    GOMODCACHE=/root/.cache/go-mod \
    GOCACHE=/root/.cache/go-build \
    npm_config_cache=/root/.cache/npm \
    UV_CACHE_DIR=/root/.cache/uv \
    PATH=/usr/local/go/bin:/usr/local/cargo/bin:/usr/share/dotnet:${PATH}

RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        autoconf \
        automake \
        bash \
        build-essential \
        ca-certificates \
        clang \
        cmake \
        curl \
        git \
        libbz2-1.0 \
        libexpat1 \
        libffi-dev \
        libffi8 \
        libgdbm-compat4 \
        libgmp10 \
        liblzma5 \
        libncursesw6 \
        libprotobuf-c-dev \
        libreadline8 \
        libsqlite3-0 \
        libssl-dev \
        libtool \
        libyaml-0-2 \
        openjdk-17-jdk-headless \
        openssh-client \
        php-cli \
        php-dev \
        pkg-config \
        protobuf-c-compiler \
        protobuf-compiler \
        socat \
        unzip \
        uuid-runtime \
        xz-utils \
        zip \
        zlib1g \
    && rm -rf /var/lib/apt/lists/*

COPY --from=python /usr/local/ /usr/local/
COPY --from=node /usr/local/ /usr/local/
COPY --from=go /usr/local/go/ /usr/local/go/
COPY --from=ruby /usr/local/ /usr/local/
COPY --from=rust /usr/local/cargo/ /usr/local/cargo/
COPY --from=rust /usr/local/rustup/ /usr/local/rustup/

RUN gem install bundler --version "${BUNDLER_VERSION}" --no-document \
    && npm install --global "pnpm@${PNPM_VERSION}" \
    && python -m pip install --no-cache-dir "uv==${UV_VERSION}" ziglang \
    && cargo install --locked cargo-zigbuild cbindgen \
    && mkdir -p /root/.cache /workspace

RUN python --version \
    && uv --version \
    && node --version \
    && pnpm --version \
    && java -version \
    && dotnet --version \
    && go version \
    && ruby --version \
    && bundle --version \
    && php --version \
    && phpize --version \
    && rustc --version \
    && cargo --version \
    && python -m ziglang version \
    && cargo zigbuild --help > /dev/null \
    && protoc --version

COPY --chmod=0755 entrypoint.sh /usr/local/bin/examples-runner-entrypoint

WORKDIR /workspace

ENTRYPOINT ["examples-runner-entrypoint"]
CMD ["sleep", "infinity"]
