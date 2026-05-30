package canvases

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/superplanehq/superplane/pkg/database"
	"github.com/superplanehq/superplane/pkg/models"
	"gorm.io/gorm"
)

func ReplayExecution(ctx context.Context, canvasID, executionID string, inputOverrides map[string]any) (*models.CanvasRun, error) {
	canvasUUID, _ := uuid.Parse(canvasID)
	execUUID, _ := uuid.Parse(executionID)

	var sandboxRun *models.CanvasRun
	err := database.Conn().Transaction(func(tx *gorm.DB) error {
		execution, err := models.FindNodeExecutionInTransaction(tx, canvasUUID, execUUID)
		if err != nil {
			return err
		}

		input, err := execution.GetInput(tx)
		if err != nil {
			return err
		}

		inputMap := input.(map[string]any)
		for k, v := range inputOverrides {
			inputMap[k] = v
		}

		sandboxRun, err = models.CreateCanvasRunInTransaction(tx, canvasUUID)
		if err != nil {
			return err
		}

		now := time.Now()
		event := models.CanvasEvent{
			WorkflowID: canvasUUID,
			NodeID:     execution.NodeID,
			Channel:    "default",
			Data:       models.NewJSONValue(inputMap),
			RunID:      sandboxRun.ID,
			State:      models.CanvasEventStatePending,
			CreatedAt:  &now,
		}
		return tx.Create(&event).Error
	})

	return sandboxRun, err
}
