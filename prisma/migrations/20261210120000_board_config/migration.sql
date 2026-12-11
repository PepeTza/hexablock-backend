-- Board size of the endless games, set by the admin (#47, api-contracts §8).
-- Additive only: no existing table changes.

-- CreateTable
CREATE TABLE "board_configs" (
    "id" UUID NOT NULL,
    "game_id" "game_id" NOT NULL,
    "radius" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "updated_by" UUID NOT NULL,

    CONSTRAINT "board_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "board_configs_game_id_key" ON "board_configs"("game_id");

-- AddForeignKey
ALTER TABLE "board_configs" ADD CONSTRAINT "board_configs_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
