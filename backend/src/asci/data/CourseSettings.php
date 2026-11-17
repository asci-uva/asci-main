<?php

namespace asci\data;

class CourseSettings implements \Serializable
{
    public $course_id;
    public $discord_server_id;
    public $show_queue_list;
    public $grouping_enabled;
    public $smart_grouping;
    public $llm_enabled;
    public $queue_enabled;
    public $tasks_enabled;
    public $tasks_min_points;
    public $archived;

    public function __construct()
    {
        
    }

    public function fromArray($data)
    {
        $this->course_id = $data['course_id'] ?? null;
        $this->discord_server_id = $data['discord_server_id'] ?? null;
        $this->show_queue_list = $data['show_queue_list'] ?? null;
        $this->grouping_enabled = $data['grouping_enabled'] ?? null;
        $this->smart_grouping = $data['smart_grouping'] ?? null;
        $this->llm_enabled = $data['llm_enabled'] ?? null;
        $this->queue_enabled = $data['queue_enabled'] ?? null;
        $this->tasks_enabled = $data['tasks_enabled'] ?? null;
        $this->tasks_min_points = $data['tasks_min_points'] ?? null;
        $this->archived = $data['archived'] ?? null;
        return $this;
    }

    public function toArray()
    {
        return array(
            "course_id" => $this->course_id,
            "discord_server_id" => $this->discord_server_id,
            "show_queue_list" => $this->show_queue_list,
            "grouping_enabled" => $this->grouping_enabled,
            "smart_grouping" => $this->smart_grouping,            
            "llm_enabled" => $this->llm_enabled,
            "queue_enabled" => $this->queue_enabled,
            "tasks_enabled" => $this->tasks_enabled,
            "tasks_min_points" => $this->tasks_min_points,
            "archived" => $this->archived
        );
    }

    public function toJSON() {
        return json_encode($this->toArray(), JSON_PRETTY_PRINT);
    }

    public function fromJSON($json) {
        $data = json_decode($json, true);
        $return = $this->fromArray($data);
        unset($data);
        return $return;
    }

    public function serialize() {
        return $this->toJSON();
    }

    public function unserialize($data) {
        $this->fromJSON($data);
    }
}