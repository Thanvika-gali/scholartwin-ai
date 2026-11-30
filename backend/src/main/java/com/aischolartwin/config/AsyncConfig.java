package com.aischolartwin.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

/**
 * Configuration for asynchronous and background execution tasks.
 * Provides a dedicated, bounded thread pool for document extraction,
 * OCR processing, chunking, and knowledge intelligence generation.
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    public static final String DOCUMENT_PROCESSING_EXECUTOR = "documentProcessingExecutor";

    @Bean(name = DOCUMENT_PROCESSING_EXECUTOR)
    public Executor documentProcessingExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(6);
        executor.setQueueCapacity(50);
        executor.setThreadNamePrefix("doc-processor-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        executor.initialize();
        return executor;
    }
}
