import { Module } from "@nestjs/common";
import { AgentService } from "./agent.service";
import {
  AppController,
  AuthController,
  IntakeController,
  RecordsController,
} from "./controllers";
import { LlmService } from "./llm.service";
import { StoreService } from "./store.service";

@Module({
  controllers: [AppController, AuthController, RecordsController, IntakeController],
  providers: [
    LlmService,
    {
      provide: AgentService,
      useFactory: (llm: LlmService) => new AgentService(llm),
      inject: [LlmService],
    },
    StoreService,
  ],
})
export class AppModule {}
