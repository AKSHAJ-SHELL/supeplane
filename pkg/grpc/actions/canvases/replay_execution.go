package canvases

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/superplanehq/superplane/pkg/database"
	"github.com/superplanehq/superplane/pkg/models"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"gorm.io/gorm"
)

func ReplayExecution(ctx context.Context, canvasID, executionID string) (*models.CanvasRun, error) {
	canvasUUID, err := uuid.Parse(canvasID)
	if err != nil {
		return nil, status.Error(codes.InvalidArgument, "invalid canvas_id")
	}
	execUUID, err := uuid.Parse(executionID)
	if err != nil {
		return nil, status.Error(codes.InvalidArgument, "invalid execution_id")
	}

	var newRun *models.CanvasRun
	err = database.Conn().Transaction(func(tx *gorm.DB) error {
		execution, err := models.FindNodeExecutionInTransaction(tx, canvasUUID, execUUID)
		if err != nil {
			return err
		}

		originalEvent, err := models.FindCanvasEventInTransaction(tx, execution.EventID)
		if err != nil {
			return err
		}

		newRun, err = models.CreateCanvasRunInTransaction(tx, canvasUUID)
		if err != nil {
			return err
		}

		now := time.Now()
		customName := "Replay"
		event := models.CanvasEvent{
			WorkflowID: canvasUUID,
			NodeID:     execution.NodeID,
			Channel:    originalEvent.Channel,
			CustomName: &customName,
			Data:       originalEvent.Data,
			RunID:      newRun.ID,
			State:      models.CanvasEventStatePending,
			CreatedAt:  &now,
		}
		return tx.Create(&event).Error
	})

	return newRun, err
}
